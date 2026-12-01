import { z } from 'zod'

// The exact shape we want back when the user asks for a brief.
export const ResearchBrief = z
  .object({
    topic: z.string().describe('The topic in a few words'),
    summary: z.string().describe('Two or three sentences'),
    keyPoints: z.array(z.string()).describe('Three to five key points'),
    openQuestions: z.array(z.string()).describe('Two or three questions worth researching next'),
    confidence: z.enum(['low', 'medium', 'high'])
  })
  .meta({ title: 'research_brief' }) // the tool name the model sees

export type ResearchBrief = z.infer<typeof ResearchBrief>
