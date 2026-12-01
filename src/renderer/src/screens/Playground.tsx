import { useState } from 'react'
import type { AgentInvokeResult } from '../../../shared/ipc'
import { BriefCard } from '../components/BriefCard'

const EXAMPLE = "What's the weather in Tokyo? Answer in one sentence."

export function Playground(): React.JSX.Element {
  const [message, setMessage] = useState(EXAMPLE)
  const [brief, setBrief] = useState(false)
  const [result, setResult] = useState<AgentInvokeResult | null>(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(): Promise<void> {
    setRunning(true)
    setError(null)
    setResult(null)
    try {
      setResult(await window.forge.agent.invoke(message, { brief }))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setRunning(false)
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 p-8">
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
        <button
          onClick={run}
          disabled={running}
          className="rounded-lg bg-primary px-5 py-2.5 font-medium text-primary-foreground disabled:opacity-60"
        >
          {running ? 'Thinking…' : 'Run'}
        </button>
      </div>

      <label className="flex items-center gap-2 text-sm text-muted-foreground">
        <input type="checkbox" checked={brief} onChange={(e) => setBrief(e.target.checked)} />
        Return a structured research brief
      </label>

      {error && <p className="rounded-lg border border-border bg-muted p-4 text-sm">{error}</p>}

      {result && (
        <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6">
          <div className="flex flex-wrap gap-2">
            {result.toolCalls.map((call, i) => (
              <span key={i} className="rounded-full bg-muted px-3 py-1 font-mono text-xs">
                {call.name}
              </span>
            ))}
          </div>
          {result.brief ? (
            <BriefCard brief={result.brief} />
          ) : (
            <p className="leading-relaxed">{result.reply}</p>
          )}
          <p className="font-mono text-xs text-muted-foreground">
            {result.model} · {result.seconds.toFixed(1)}s
          </p>
          {result.files.length > 0 && (
            <p className="text-sm text-muted-foreground">
              Files in agent state:{' '}
              <span className="font-mono text-success">{result.files.join(', ')}</span>
            </p>
          )}
        </section>
      )}
    </main>
  )
}
