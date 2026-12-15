import { TavilySearch } from '@langchain/tavily'

// Lesson 32: an optional search tool. With a Tavily key (Keys screen or .env.local), the
// researcher finds pages with a search instead of guessing URLs. Without one, nothing changes.
export function webSearchTools(): TavilySearch[] {
  if (!process.env.TAVILY_API_KEY) return []
  return [new TavilySearch({ maxResults: 5, topic: 'general' })]
}
