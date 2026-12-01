import { createDeepAgent } from 'deepagents'
import type { ModelChoice } from '../../shared/ipc'
import { createModel } from './models'
import { getWeather } from './tools/get-weather'

export type ForgeAgent = ReturnType<typeof createDeepAgent>

// Always pass a model: without one, deepagents falls back to an Anthropic model.
export function createAgent(choice: ModelChoice): ForgeAgent {
  return createDeepAgent({
    model: createModel(choice),
    tools: [getWeather]
  })
}
