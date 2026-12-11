import { tool } from 'langchain'
import { z } from 'zod'
import { act, navigate, screenshot, snapshot } from '../../browser'

// Three browser tools, shaped like Stagehand's: read the page, act on it, look at it.
export const browserNavigate = tool(
  async ({ url }) => {
    await navigate(url)
    return snapshot()
  },
  {
    name: 'browser_navigate',
    description: 'Open a web page in the browser and return a snapshot of it.',
    schema: z.object({ url: z.string().describe('A full http or https URL') })
  }
)

export const browserSnapshot = tool(async () => snapshot(), {
  name: 'browser_snapshot',
  description:
    'Read the current page: its URL, title, visible text, and interactive elements labeled [1], [2], ... ' +
    'Element IDs are valid only for the latest snapshot.',
  schema: z.object({})
})

export const browserRun = tool(async (step) => act(step), {
  name: 'browser_run',
  description:
    'Act on the current page: click or fill an element by its snapshot ID, press a key, scroll, or go back.',
  schema: z.discriminatedUnion('action', [
    z.object({ action: z.literal('click'), id: z.number() }),
    z.object({ action: z.literal('fill'), id: z.number(), text: z.string() }),
    z.object({ action: z.literal('press'), key: z.string().describe('For example Enter') }),
    z.object({ action: z.literal('scroll'), direction: z.enum(['up', 'down']) }),
    z.object({ action: z.literal('back') })
  ])
})

// The screenshot goes back to the model as an image block, next to a line of text.
export const browserScreenshot = tool(
  async () => [
    { type: 'text', text: 'A screenshot of the current page.' },
    { type: 'image', mimeType: 'image/jpeg', data: await screenshot() }
  ],
  {
    name: 'browser_screenshot',
    description: 'Look at the rendered page as an image.',
    schema: z.object({})
  }
)

export const browserTools = [browserNavigate, browserSnapshot, browserRun, browserScreenshot]
