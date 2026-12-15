import { RemoteGraph } from '@langchain/langgraph/remote'
import { loadSettings } from '../settings'

// Lesson 33: the hosted agent from mda/, reached with RemoteGraph. It speaks the same
// Agent Server API as our local graph server, and streamEvents v3 gives the same protocol
// events as a local agent, so the window can't tell the two apart.
// The LangSmith key stays here, in the main process.

let cached: { url: string; graph: RemoteGraph } | null = null

export function hostedGraph(): RemoteGraph | null {
  const { transport, hostedUrl } = loadSettings()
  if (transport !== 'hosted' || !hostedUrl || !process.env.LANGSMITH_API_KEY) return null
  if (cached?.url !== hostedUrl) {
    cached = {
      url: hostedUrl,
      graph: new RemoteGraph({
        // mda deploy registers the graph under the agent's name in mda/agent.ts.
        graphId: 'forge-agent',
        url: hostedUrl,
        apiKey: process.env.LANGSMITH_API_KEY
      })
    }
  }
  return cached.graph
}

export function forgetHostedGraph(): void {
  cached = null
}
