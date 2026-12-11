import { randomUUID } from 'node:crypto'
import { tool } from 'langchain'
import type { StructuredToolInterface } from '@langchain/core/tools'
import { z } from 'zod'
import type { AnyBackendProtocol } from 'deepagents'
import { searchIndex } from '../../retrieval'

// Search the user's documents, and save each match as a file the agent can read.
// Like the RAG tutorial: the chunks go to the filesystem, not into the conversation.
export function createSearchDocuments(backend: AnyBackendProtocol): StructuredToolInterface {
  return tool(
    async ({ query }) => {
      const found = await searchIndex(query)
      if (found.length === 0) return 'No matches. Has the workspace been indexed?'
      const batch = randomUUID().slice(0, 8)
      const encoder = new TextEncoder()
      const uploads: [string, Uint8Array][] = found.map((chunk, i) => [
        `/retrieved/${batch}/chunk_${i + 1}.md`,
        encoder.encode(`# Source: ${chunk.source}\n\n${chunk.text}`)
      ])
      await backend.uploadFiles?.(uploads)
      return `Saved ${uploads.length} matching chunks:\n${uploads.map(([path]) => path).join('\n')}`
    },
    {
      name: 'search_documents',
      description:
        "Search the user's indexed workspace documents. Saves matching chunks as files and returns their paths.",
      schema: z.object({ query: z.string().describe('A natural language search query') })
    }
  )
}
