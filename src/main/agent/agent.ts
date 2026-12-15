import {
  CompositeBackend,
  createDeepAgent,
  createSummarizationMiddleware,
  FilesystemBackend,
  StateBackend,
  type AnyBackendProtocol,
  type FilesystemPermission
} from 'deepagents'
import { piiMiddleware, toolCallLimitMiddleware, toolStrategy, todoListMiddleware } from 'langchain'
import { createAuditMiddleware } from './middleware/audit'
import { createFaultTolerance } from './middleware/fault-tolerance'
import { z } from 'zod'
import type { ModelChoice } from '../../shared/ipc'
import { mcpTools } from './mcp'
import { checkpointer } from './memory'
import { createModel } from './models'
import { loadSettings } from '../settings'
import { INTERPRETER_PROMPT, SANDBOX_PROMPT, SYSTEM_PROMPT, WORKSPACE_PROMPT } from './prompts'
import { currentSandbox } from '../sandbox'
import { buildPermissions } from './permissions'
import { ResearchBrief } from './schemas/research-brief'
import { getWeather } from './tools/get-weather'
import { browserTools } from './tools/browser'
import { createInterpreter } from './interpreter'
import { createAsyncSubagents, createSubagents } from './subagents'
import { graphServerUrl } from '../graph-server'
import { builtinSkillsDir, userSkillsDir } from '../skills'
import { memoriesDir } from '../memories'
import { createSearchDocuments } from './tools/search-documents'

// Extra state that travels with every run, next to messages and files.
const ForgeState = z.object({
  topic: z.string().default('')
})

// Where files live. Paths under /workspace/ go to the real folder on disk;
// everything else, like offloaded tool results, stays in the thread's state.
// Lesson 12: with a sandbox, everything else lives in the container instead,
// and the agent gets an execute tool. Commands always run on the default backend.
// Lesson 15: two more routes, for the built-in skills and the user's skills.
// Lesson 16: and one for long-term memory, a folder that outlives every thread.
function createBackend(workspace: string | null): AnyBackendProtocol {
  const sandbox = currentSandbox()
  const scratch = sandbox ?? new StateBackend()
  return new CompositeBackend(scratch, {
    '/skills/builtin/': new FilesystemBackend({ rootDir: builtinSkillsDir(), virtualMode: true }),
    '/skills/user/': new FilesystemBackend({ rootDir: userSkillsDir(), virtualMode: true }),
    '/memories/': new FilesystemBackend({ rootDir: memoriesDir(), virtualMode: true }),
    ...(workspace
      ? { '/workspace/': new FilesystemBackend({ rootDir: workspace, virtualMode: true }) }
      : {})
  })
}

// Later sources win, so a skill of yours replaces a built-in one with the same name.
const SKILL_SOURCES = ['/skills/builtin/', '/skills/user/']

// The built-in skills ship with the app: the agent may read them, never change them.
const BUILTIN_READ_ONLY: FilesystemPermission = {
  operations: ['write'],
  paths: ['/skills/builtin/**'],
  mode: 'deny'
}

// Lesson 12: a shell can reach any path in the sandbox, so path rules can't hold there.
// Deep agents only accepts rules scoped to a route, like the workspace, so we keep those.
function createPermissions(workspace: string | null): FilesystemPermission[] {
  const rules = [BUILTIN_READ_ONLY, ...buildPermissions(loadSettings().permissions)]
  if (!currentSandbox()) return rules
  const routed = (p: string): boolean =>
    p.startsWith('/skills/') ||
    p.startsWith('/memories/') ||
    (workspace !== null && p.startsWith('/workspace/'))
  return rules
    .map((rule) => ({ ...rule, paths: rule.paths.filter(routed) }))
    .filter((rule) => rule.paths.length > 0)
}

// Lesson 18: our own summarization middleware. It has the same name as the built-in one,
// so it replaces it in place. Gemini's model profile is empty, so the default would
// fall back to 170,000 tokens; here the user decides when to compact.
function createCompaction(
  backend: AnyBackendProtocol
): ReturnType<typeof createSummarizationMiddleware> {
  return createSummarizationMiddleware({
    backend,
    trigger: { type: 'tokens', value: loadSettings().compactAt },
    keep: { type: 'messages', value: 6 }
  })
}

function createPrompt(workspace: string | null): string {
  let prompt = SYSTEM_PROMPT
  if (workspace) prompt += WORKSPACE_PROMPT
  if (currentSandbox()) prompt += SANDBOX_PROMPT
  if (loadSettings().interpreter) prompt += INTERPRETER_PROMPT
  return prompt
}

// Lesson 26: the names of our middleware, in order, for the Middleware screen.
let ourMiddleware: string[] = []
export function middlewareNames(): string[] {
  return ourMiddleware
}

// The agent's type is long and inferred from its options; spelling it out adds nothing.
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
export function createAgent(choice: ModelChoice, brief: boolean) {
  const { workspace } = loadSettings()
  // Lesson 17: one backend, shared with the search tool, so its files land in the same place.
  const backend = createBackend(workspace)
  // Lesson 26: the order matters. The first middleware wraps all the others, so the audit
  // log sees every tool call, and email addresses are hidden before compaction stores text.
  const middleware = [
    createAuditMiddleware(),
    // Lesson 26: email addresses never reach the model, not even in tool results.
    piiMiddleware('email', { strategy: 'redact', applyToToolResults: true }),
    createCompaction(backend),
    // Lesson 20: planning. Adds write_todos and a todos channel in the agent's state.
    todoListMiddleware(),
    // Lesson 26: a runaway loop of page visits stops at 15 per run.
    toolCallLimitMiddleware({ toolName: 'browser_navigate', runLimit: 15 }),
    // Lesson 27: limits, fallback, refusals and retries, in that order.
    ...createFaultTolerance(choice),
    ...(loadSettings().interpreter ? [createInterpreter()] : [])
  ]
  ourMiddleware = middleware.map((m) => m.name)
  return createDeepAgent({
    model: createModel(choice),
    systemPrompt: createPrompt(workspace),
    backend,
    // Lesson 10: rules for read_file, write_file and friends.
    permissions: createPermissions(workspace),
    // Our own tools, the browser (Lesson 13), and every tool from the connected MCP servers.
    tools: [getWeather, createSearchDocuments(backend), ...browserTools, ...mcpTools()],
    // Lesson 14: an eval tool, for work that's better done in code.
    // Lesson 18: and summarization with our own trigger.
    middleware,
    // Lesson 21: helpers for the task tool. The general-purpose subagent is added for us.
    // Lesson 24: plus one that runs in the background, on the local Agent Server.
    subagents: [...createSubagents(), ...createAsyncSubagents(graphServerUrl())],
    // Lesson 15: skills, discovered from both folders.
    skills: SKILL_SOURCES,
    // Lesson 16: loaded into the system prompt; the agent updates it with edit_file.
    memory: ['/memories/AGENTS.md'],
    // Lesson 25: tools that change things wait for the user. Reads never do.
    interruptOn: {
      write_file: { allowedDecisions: ['approve', 'edit', 'reject'] },
      edit_file: { allowedDecisions: ['approve', 'edit', 'reject'] },
      execute: { allowedDecisions: ['approve', 'reject'] },
      eval: { allowedDecisions: ['approve', 'reject'] }
    },
    stateSchema: ForgeState,
    checkpointer,
    // When we want a brief, the agent must finish by returning a ResearchBrief.
    ...(brief ? { responseFormat: toolStrategy(ResearchBrief) } : {})
  })
}

export type ForgeAgent = ReturnType<typeof createAgent>
