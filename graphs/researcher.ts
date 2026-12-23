import { createDeepAgent } from 'deepagents'
import { tool } from 'langchain'
import { z } from 'zod'
import { createModel } from '../src/main/agent/models'
import { retryModelCalls } from '../src/main/agent/middleware/fault-tolerance'

// Lesson 24: the background researcher. It runs on a local Agent Server, not inside the
// app, so it can't use Electron: no browser panel. It reads pages with a plain fetch.
// Keys come from the environment the app passes to the server, never from a file here.

export const fetchPage = tool(
  async ({ url }) => {
    const res = await fetch(url, { headers: { 'user-agent': 'ForgeAgent/0.1 (research)' } })
    if (!res.ok) return `Could not open ${url}: HTTP ${res.status}`
    const html = await res.text()
    // Good enough for research: drop scripts, styles and tags, keep the words.
    const text = html
      .replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    return text.slice(0, 12_000)
  },
  {
    name: 'fetch_page',
    description: 'Reads the text of one web page. Use official documentation where you can.',
    schema: z.object({ url: z.string().url() })
  }
)

export const graph = createDeepAgent({
  model: createModel({ provider: 'google', model: 'gemini-3.5-flash-lite' }),
  systemPrompt: `You are a background researcher. You work while the user does other things.
1. Plan the research with write_todos.
2. Read at most five pages with fetch_page. Never guess what a page says.
3. Finish with a report of at most 300 words: findings as bullet points, each ending with
   a source number, then a numbered list of the URLs you used.`,
  tools: [fetchPage],
  // Lesson 27: its own retries for a busy model.
  middleware: [retryModelCalls()]
})
