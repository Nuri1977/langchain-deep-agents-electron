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

// RemoteGraph 1.7.5 sends a resume Command as ordinary input when streaming v3, so the
// deployment never sees the decision. For a hosted resume we use input.respond instead.
export class HostedResume {
  constructor(
    readonly interruptId: string,
    readonly response: unknown
  ) {}
}

type ThreadEvent = { seq?: number }
type Subscription = AsyncIterable<ThreadEvent>
type ThreadStream = {
  subscribe(options: { channels: string[] }): Promise<Subscription>
  input: {
    respond(params: { namespace: string[]; interrupt_id: string; response: unknown }): Promise<void>
  }
  close(): Promise<void>
}
type StreamingClient = {
  threads: { stream(threadId: string, options: { assistantId: string }): ThreadStream }
}

const CHANNELS = [
  'values',
  'updates',
  'messages',
  'tools',
  'lifecycle',
  'input',
  'checkpoints',
  'tasks',
  'custom'
]

export async function* resumeHosted(
  graph: RemoteGraph,
  threadId: string,
  resume: HostedResume,
  signal: AbortSignal
): AsyncGenerator<ThreadEvent> {
  const { client } = graph as unknown as { client: StreamingClient }
  const thread = client.threads.stream(threadId, { assistantId: 'forge-agent' })
  const close = (): void => void thread.close()
  signal.addEventListener('abort', close, { once: true })
  try {
    // The thread's event log replays from the start. Read the paused run first and
    // remember how far it got, so the window only receives what happens after the answer.
    let seen = 0
    for await (const event of await thread.subscribe({ channels: CHANNELS })) {
      seen = Math.max(seen, event.seq ?? 0)
    }
    await thread.input.respond({
      namespace: [],
      interrupt_id: resume.interruptId,
      response: resume.response
    })
    for await (const event of await thread.subscribe({ channels: CHANNELS })) {
      if ((event.seq ?? 0) > seen) yield event
    }
  } finally {
    signal.removeEventListener('abort', close)
    await thread.close()
  }
}
