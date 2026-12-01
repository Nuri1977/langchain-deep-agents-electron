import { createDeepAgent } from 'deepagents'
import { getWeather } from './tools/get-weather'

// Always pass a model: without one, deepagents falls back to an Anthropic model.
export function createAgent(): ReturnType<typeof createDeepAgent> {
  return createDeepAgent({
    model: 'google:gemini-3.5-flash-lite',
    tools: [getWeather]
  })
}
