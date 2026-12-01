import { useState } from 'react'
import type { AgentInvokeResult } from '../../../shared/ipc'
import { BriefCard } from '../components/BriefCard'
import { useAgentStream } from '../lib/use-agent-stream'

const EXAMPLE = "What's the weather in Tokyo and in Oslo? Then compare them in three sentences."

export function Playground(): React.JSX.Element {
  const [message, setMessage] = useState(EXAMPLE)
  const [brief, setBrief] = useState(false)
  const [briefResult, setBriefResult] = useState<AgentInvokeResult | null>(null)
  const [briefRunning, setBriefRunning] = useState(false)
  const stream = useAgentStream()
  const running = briefRunning || stream.status === 'running'

  async function run(): Promise<void> {
    if (!brief) return stream.start(message) // stream tokens as they arrive
    setBriefRunning(true)
    setBriefResult(null)
    try {
      setBriefResult(await window.forge.agent.invoke(message, { brief: true }))
    } finally {
      setBriefRunning(false)
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 gap-6 overflow-hidden p-8">
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto">
        <div>
          <p className="text-sm text-muted-foreground">Playground</p>
          <h2 className="text-2xl font-semibold">Ask the deep agent</h2>
        </div>

        <div className="flex gap-3">
          <input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="flex-1 rounded-lg border border-border bg-card px-4 py-2.5 outline-none focus:border-ring"
          />
          {stream.status === 'running' ? (
            <button onClick={stream.stop} className="rounded-lg bg-muted px-5 py-2.5 font-medium">
              Stop
            </button>
          ) : (
            <button
              onClick={run}
              disabled={running}
              className="rounded-lg bg-primary px-5 py-2.5 font-medium text-primary-foreground disabled:opacity-60"
            >
              {briefRunning ? 'Thinking…' : 'Run'}
            </button>
          )}
        </div>

        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" checked={brief} onChange={(e) => setBrief(e.target.checked)} />
          Return a structured research brief
        </label>

        {brief && briefResult?.brief && (
          <section className="rounded-2xl border border-border bg-card p-6">
            <BriefCard brief={briefResult.brief} />
          </section>
        )}

        {!brief && stream.status !== 'idle' && (
          <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6">
            <div className="flex flex-wrap gap-2">
              {stream.tools.map((tool) => (
                <span key={tool.id} className="rounded-full bg-muted px-3 py-1 font-mono text-xs">
                  {tool.done ? '✓' : '…'} {tool.name}
                </span>
              ))}
            </div>
            <p className="whitespace-pre-wrap leading-relaxed">
              {stream.text}
              {stream.status === 'running' && <span className="animate-pulse text-primary">▍</span>}
            </p>
            <p className="font-mono text-xs text-muted-foreground">
              {stream.status === 'cancelled' ? 'Stopped' : stream.summary}
            </p>
          </section>
        )}
      </div>

      <aside className="hidden w-80 shrink-0 flex-col gap-2 rounded-2xl border border-border bg-card p-4 lg:flex">
        <p className="text-sm font-medium text-muted-foreground">Event log</p>
        {stream.log.map((line, i) => (
          <p key={i} className="truncate font-mono text-xs text-muted-foreground">
            {line}
          </p>
        ))}
      </aside>
    </main>
  )
}
