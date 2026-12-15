import { tool } from 'langchain'
import { z } from 'zod'

// Reads one page as text. The hosted agent has no browser panel.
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
