import {
  CompositeBackend,
  createDeepAgent,
  FilesystemBackend,
  StateBackend,
  type AnyBackendProtocol,
  type FilesystemPermission
} from 'deepagents'
import { toolStrategy } from 'langchain'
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

// Extra state that travels with every run, next to messages and files.
const ForgeState = z.object({
  topic: z.string().default('')
})

// Where files live. Paths under /workspace/ go to the real folder on disk;
// everything else, like offloaded tool results, stays in the thread's state.
// Lesson 12: with a sandbox, everything else lives in the container instead,
// and the agent gets an execute tool. Commands always run on the default backend.
function createBackend(workspace: string | null): AnyBackendProtocol {
  const sandbox = currentSandbox()
  const scratch = sandbox ?? new StateBackend()
  if (!workspace) return scratch
  return new CompositeBackend(scratch, {
    '/workspace/': new FilesystemBackend({ rootDir: workspace, virtualMode: true })
  })
}

// Lesson 12: a shell can reach any path in the sandbox, so path rules can't hold there.
// Deep agents only accepts rules scoped to a route, like the workspace, so we keep those.
function createPermissions(workspace: string | null): FilesystemPermission[] {
  const rules = buildPermissions(loadSettings().permissions)
  if (!currentSandbox()) return rules
  if (!workspace) return []
  return rules
    .map((rule) => ({ ...rule, paths: rule.paths.filter((p) => p.startsWith('/workspace/')) }))
    .filter((rule) => rule.paths.length > 0)
}

function createPrompt(workspace: string | null): string {
  let prompt = SYSTEM_PROMPT
  if (workspace) prompt += WORKSPACE_PROMPT
  if (currentSandbox()) prompt += SANDBOX_PROMPT
  if (loadSettings().interpreter) prompt += INTERPRETER_PROMPT
  return prompt
}

export function createAgent(choice: ModelChoice, brief: boolean) {
  const { workspace } = loadSettings()
  return createDeepAgent({
    model: createModel(choice),
    systemPrompt: createPrompt(workspace),
    backend: createBackend(workspace),
    // Lesson 10: rules for read_file, write_file and friends.
    permissions: createPermissions(workspace),
    // Our own tools, the browser (Lesson 13), and every tool from the connected MCP servers.
    tools: [getWeather, ...browserTools, ...mcpTools()],
    // Lesson 14: an eval tool, for work that's better done in code.
    middleware: loadSettings().interpreter ? [createInterpreter()] : [],
    stateSchema: ForgeState,
    checkpointer,
    // When we want a brief, the agent must finish by returning a ResearchBrief.
    ...(brief ? { responseFormat: toolStrategy(ResearchBrief) } : {})
  })
}

export type ForgeAgent = ReturnType<typeof createAgent>
