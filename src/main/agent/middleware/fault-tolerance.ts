import {
  modelCallLimitMiddleware,
  modelFallbackMiddleware,
  modelRefusalMiddleware,
  modelRetryMiddleware,
  toolRetryMiddleware,
  type AgentMiddleware
} from 'langchain'
import type { ModelChoice } from '../../../shared/ipc'
import { createModel } from '../models'

// Lesson 27: which errors are worth another try. Rate limits, busy servers and a dropped
// connection usually pass. A bad request or a wrong key fails the same way every time.
export function isRetryable(error: Error): boolean {
  const status =
    (error as { status?: number; response?: { status?: number } }).status ??
    (error as { response?: { status?: number } }).response?.status
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504)
    return true
  if (typeof status === 'number' && status >= 400 && status < 500) return false
  return /fetch failed|ECONNRESET|ETIMEDOUT|ENOTFOUND|network|socket hang up/i.test(error.message)
}

// The model from the other provider, used when the chosen one keeps failing.
// Only when its key is set: a fallback without a key would just fail a second way.
function fallbackFor(choice: ModelChoice): ModelChoice | null {
  if (choice.provider === 'google') {
    return process.env.NVIDIA_API_KEY
      ? { provider: 'nvidia', model: 'nvidia/nemotron-3.5-lightning-30b-a3b' }
      : null
  }
  return process.env.GOOGLE_API_KEY ? { provider: 'google', model: 'gemini-3.5-flash' } : null
}

// Subagents and the background researcher don't inherit the main agent's middleware,
// and their models no longer retry on their own. So each one gets this.
//
// When the retries run out, "continue" hands back the error as a reply, which suits a
// helper. The main agent uses "error", so the fallback outside it can take over.
export function retryModelCalls(onFailure: 'continue' | 'error' = 'continue'): AgentMiddleware {
  return modelRetryMiddleware({
    maxRetries: 4,
    initialDelayMs: 2000,
    retryOn: isRetryable,
    onFailure
  }) as AgentMiddleware
}

// The first middleware wraps the ones after it. So the fallback sits outside the retry:
// the chosen model gets its retries first, and only then does the other provider step in.
export function createFaultTolerance(choice: ModelChoice): AgentMiddleware[] {
  const fallback = fallbackFor(choice)
  return [
    // A hard stop for a run that loops: 40 model calls is far more than any good answer needs.
    modelCallLimitMiddleware({ runLimit: 40 }),
    ...(fallback ? [modelFallbackMiddleware(createModel(fallback))] : []),
    // A refusal arrives as a normal response. This turns it into an error,
    // so the fallback above gets a chance to answer instead.
    modelRefusalMiddleware(),
    retryModelCalls('error'),
    // Pages and the search index can fail for a moment; two more tries, then report it.
    toolRetryMiddleware({ tools: ['browser_navigate', 'search_documents'], maxRetries: 2 })
  ] as AgentMiddleware[]
}
