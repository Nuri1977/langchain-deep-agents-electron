import { LangGraphAgent } from '@ag-ui/langgraph'

// Lesson 28: the same agent, seen through AG-UI, the protocol many web chat UIs speak.
// This connects to the local Agent Server from Lesson 24 (pnpm graph-server) and prints
// every AG-UI event of one run, so you can see what a front end would receive.
//
//   pnpm agui "What is the Agent Client Protocol?"

const url = process.env.FORGE_AGENT_SERVER ?? 'http://127.0.0.1:2024'
const question = process.argv.slice(2).join(' ') || 'What is the Agent Client Protocol?'

const agent = new LangGraphAgent({ deploymentUrl: url, graphId: 'researcher' })

const input = {
  threadId: crypto.randomUUID(),
  runId: crypto.randomUUID(),
  messages: [{ id: crypto.randomUUID(), role: 'user', content: question }],
  tools: [],
  context: [],
  state: {},
  forwardedProps: {}
} as unknown as Parameters<typeof agent.run>[0]

agent.run(input).subscribe({
  next: (event) => {
    // One line per event: its type, then the interesting part, kept short.
    const { type, ...rest } = event as { type: string } & Record<string, unknown>
    const detail = JSON.stringify(rest)
    console.log(type.padEnd(28), detail.length > 120 ? detail.slice(0, 117) + '...' : detail)
  },
  error: (err) => {
    console.error('AG-UI run failed:', err instanceof Error ? err.message : err)
    process.exitCode = 1
  },
  complete: () => console.log('done')
})
