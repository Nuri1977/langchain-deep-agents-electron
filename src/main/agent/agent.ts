import {
  CompositeBackend,
  createDeepAgent,
  FilesystemBackend,
  StateBackend,
  type AnyBackendProtocol
} from 'deepagents'
import { toolStrategy } from 'langchain'
import { z } from 'zod'
import type { ModelChoice } from '../../shared/ipc'
import { mcpTools } from './mcp'
import { checkpointer } from './memory'
import { createModel } from './models'
import { loadSettings } from '../settings'
import { SYSTEM_PROMPT, WORKSPACE_PROMPT } from './prompts'
import { buildPermissions } from './permissions'
import { ResearchBrief } from './schemas/research-brief'
import { getWeather } from './tools/get-weather'

// Extra state that travels with every run, next to messages and files.
const ForgeState = z.object({
  topic: z.string().default('')
})

// Where files live. Paths under /workspace/ go to the real folder on disk;
// everything else, like offloaded tool results, stays in the thread's state.
function createBackend(workspace: string | null): AnyBackendProtocol {
  if (!workspace) return new StateBackend()
  return new CompositeBackend(new StateBackend(), {
    '/workspace/': new FilesystemBackend({ rootDir: workspace, virtualMode: true })
  })
}

export function createAgent(choice: ModelChoice, brief: boolean) {
  const { workspace } = loadSettings()
  return createDeepAgent({
    model: createModel(choice),
    systemPrompt: workspace ? SYSTEM_PROMPT + WORKSPACE_PROMPT : SYSTEM_PROMPT,
    backend: createBackend(workspace),
    // Lesson 10: rules for read_file, write_file and friends.
    permissions: buildPermissions(loadSettings().permissions),
    // Our own tool, plus every tool from the connected MCP servers.
    tools: [getWeather, ...mcpTools()],
    stateSchema: ForgeState,
    checkpointer,
    // When we want a brief, the agent must finish by returning a ResearchBrief.
    ...(brief ? { responseFormat: toolStrategy(ResearchBrief) } : {})
  })
}

export type ForgeAgent = ReturnType<typeof createAgent>
