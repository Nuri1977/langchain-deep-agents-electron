import { ConfigurableModel } from 'langchain/chat_models/universal'
import type { BaseChatModel } from '@langchain/core/language_models/chat_models'
import type { ModelChoice } from '../../shared/ipc'

const NVIDIA_BASE_URL = 'https://integrate.api.nvidia.com/v1'

// Lesson 19: a ConfigurableModel, the same object initChatModel builds. It still gives us
// full control (key, base URL, parameters), and it remembers its provider and model name.
// That's how deep agents finds the harness profile: provider:model, like google:gemini-3.5-flash.
// A plain ChatGoogle instance carries neither, so no profile would ever apply to it.
export function createModel({ provider, model }: ModelChoice): BaseChatModel {
  if (provider === 'nvidia') {
    // NVIDIA NIM speaks the OpenAI API, so the provider is openai, with NVIDIA's base URL.
    return new ConfigurableModel({
      defaultConfig: {
        model,
        modelProvider: 'openai',
        apiKey: process.env.NVIDIA_API_KEY,
        configuration: { baseURL: process.env.NVIDIA_BASE_URL ?? NVIDIA_BASE_URL },
        temperature: 0.2,
        // Lesson 27: retries live in middleware now, where we choose what's worth retrying.
        maxRetries: 0
      }
    })
  }
  return new ConfigurableModel({
    defaultConfig: {
      model,
      modelProvider: 'google',
      apiKey: process.env.GOOGLE_API_KEY,
      temperature: 0.2,
      // Lesson 27: retries live in middleware now (see middleware/fault-tolerance.ts),
      // where we choose which errors are worth another try. 0 avoids retrying twice.
      maxRetries: 0
    }
  })
}

// The key deep agents looks up for a model choice.
export function profileKey({ provider, model }: ModelChoice): string {
  return `${provider === 'nvidia' ? 'openai' : 'google'}:${model}`
}
