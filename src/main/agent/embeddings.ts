import { Embeddings } from '@langchain/core/embeddings'

const URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:batchEmbedContents'
const DIMENSIONS = 768 // smaller vectors: plenty for a desktop corpus, and a smaller index
const BATCH = 50

type TaskType = 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY'

// LangChain embeddings for Gemini, called over REST with the key we already have.
// Documents and queries are embedded with different task types, as Gemini recommends.
export class GeminiEmbeddings extends Embeddings {
  constructor() {
    super({ maxRetries: 3 })
  }

  private async embed(texts: string[], taskType: TaskType): Promise<number[][]> {
    const vectors: number[][] = []
    for (let i = 0; i < texts.length; i += BATCH) {
      const requests = texts.slice(i, i + BATCH).map((text) => ({
        model: 'models/gemini-embedding-001',
        content: { parts: [{ text }] },
        taskType,
        outputDimensionality: DIMENSIONS
      }))
      const response = await this.caller.call(() =>
        fetch(URL, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-goog-api-key': process.env.GOOGLE_API_KEY ?? ''
          },
          body: JSON.stringify({ requests })
        })
      )
      if (!response.ok) throw new Error(`Embedding failed: ${response.status}`)
      const json = (await response.json()) as { embeddings: { values: number[] }[] }
      vectors.push(...json.embeddings.map((e) => e.values))
    }
    return vectors
  }

  embedDocuments(texts: string[]): Promise<number[][]> {
    return this.embed(texts, 'RETRIEVAL_DOCUMENT')
  }

  async embedQuery(text: string): Promise<number[]> {
    return (await this.embed([text], 'RETRIEVAL_QUERY'))[0]
  }
}
