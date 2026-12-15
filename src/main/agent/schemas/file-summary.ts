import { z } from 'zod'

// Lesson 23: what the summarizer returns for one file, when code asks for it with task().
// Code passes the JSON Schema as responseSchema, so each result arrives as an object,
// ready to sort, filter and join in the same eval. No parsing of free text.
export const FileSummary = z.object({
  path: z.string().describe('The file that was summarized'),
  summary: z.string().describe('What the file is about, in at most 60 words'),
  tags: z.array(z.string()).max(5).describe('Up to five lowercase topic tags')
})

export type FileSummary = z.infer<typeof FileSummary>

// The same shape as JSON Schema, the format task() accepts.
export const FILE_SUMMARY_JSON_SCHEMA = JSON.stringify(z.toJSONSchema(FileSummary))
