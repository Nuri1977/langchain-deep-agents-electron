import { defineDeepAgent } from 'managed-deepagents'
import { getWeather } from './tools/get-weather'
import { fetchPage } from './tools/fetch-page'

// Lesson 33: Forge Agent as a Managed Deep Agent. The same agent, hosted by LangSmith:
// threads, memory and the checkpointer belong to the platform, so this file only says
// what's ours. The system prompt is instructions.md; skills/ is synced on deploy.
//
// `name` is permanent once deployed: threads and memory hang on it.
export const agent = defineDeepAgent({
  name: 'forge-agent',
  model: 'google:gemini-3.5-flash',
  tools: [getWeather, fetchPage],
  subagents: [
    {
      name: 'researcher',
      description:
        'Researches one question by reading web pages, and returns a short brief with sources. ' +
        'Use it for any question that needs facts from the web.',
      systemPrompt: `You are a careful web researcher.
1. Read at most two relevant pages with fetch_page. Prefer official documentation.
2. Never guess what a page says.
3. Return a brief of at most 120 words: 3 to 5 bullet points, each ending with a source
   number, then a numbered list of the URLs you used. Nothing else.`,
      tools: [fetchPage],
      model: 'google:gemini-3.5-flash-lite'
    },
    {
      name: 'critic',
      description:
        'Reviews a draft answer for claims that its sources do not support, and returns a short list of fixes.',
      systemPrompt: `You review drafts. Return at most five bullet points, each naming one problem and how
to fix it. If the draft is fine, return exactly: No changes needed. Do not call any tools.`,
      tools: [],
      model: 'google:gemini-3.5-flash-lite'
    }
  ],
  // The same rule as the desktop app: changes wait for a yes.
  interruptOn: {
    write_file: { allowedDecisions: ['approve', 'edit', 'reject'] },
    edit_file: { allowedDecisions: ['approve', 'edit', 'reject'] }
  }
})
