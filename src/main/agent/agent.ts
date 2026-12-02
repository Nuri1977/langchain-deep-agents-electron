import { createDeepAgent } from 'deepagents'
import { toolStrategy } from 'langchain'
import { z } from 'zod'
import type { ModelChoice } from '../../shared/ipc'
import { mcpTools } from './mcp'
import { checkpointer } from './memory'
import { createModel } from './models'
import { SYSTEM_PROMPT } from './prompts'
import { ResearchBrief } from './schemas/research-brief'
import { getWeather } from './tools/get-weather'

// Extra state that travels with every run, next to messages and files.
const ForgeState = z.object({
  topic: z.string().default('')
})

export function createAgent(choice: ModelChoice, brief: boolean) {
  return createDeepAgent({
    model: createModel(choice),
    systemPrompt: SYSTEM_PROMPT,
    // Our own tool, plus every tool from the connected MCP servers.
    tools: [getWeather, ...mcpTools()],
    stateSchema: ForgeState,
    checkpointer,
    // When we want a brief, the agent must finish by returning a ResearchBrief.
    ...(brief ? { responseFormat: toolStrategy(ResearchBrief) } : {})
  })
}

export type ForgeAgent = ReturnType<typeof createAgent>
