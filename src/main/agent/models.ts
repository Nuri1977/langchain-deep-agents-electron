import { ChatGoogle } from '@langchain/google'
import { ChatOpenAI } from '@langchain/openai'
import type { BaseChatModel } from '@langchain/core/language_models/chat_models'
import type { ModelChoice } from '../../shared/ipc'

const NVIDIA_BASE_URL = 'https://integrate.api.nvidia.com/v1'

// A model instance gives us full control: which key, which base URL, which parameters.
export function createModel({ provider, model }: ModelChoice): BaseChatModel {
  if (provider === 'nvidia') {
    // NVIDIA NIM speaks the OpenAI API, so we reuse ChatOpenAI with NVIDIA's base URL.
    return new ChatOpenAI({
      model,
      apiKey: process.env.NVIDIA_API_KEY,
      configuration: { baseURL: process.env.NVIDIA_BASE_URL ?? NVIDIA_BASE_URL },
      temperature: 0.2
    })
  }
  return new ChatGoogle({ model, apiKey: process.env.GOOGLE_API_KEY, temperature: 0.2 })
}
