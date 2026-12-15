import { useEffect, useState } from 'react'
import type { AuditEntry, TracingStatus } from '../../../shared/ipc'

// Lesson 26: the middleware stack, outermost first, and the last 50 lines of the audit log.
export function Middleware(): React.JSX.Element {
  const [names, setNames] = useState<string[]>([])
  const [audit, setAudit] = useState<AuditEntry[]>([])
  const [tracing, setTracing] = useState<TracingStatus | null>(null) // Lesson 29

  useEffect(() => {
    void window.forge.middleware.list().then(setNames)
    void window.forge.tracing.get().then(setTracing)
    const load = (): void => void window.forge.middleware.audit().then(setAudit)
    load()
    // The log grows while the agent works; a light refresh keeps the screen current.
    const timer = setInterval(load, 3000)
    return () => clearInterval(timer)
  }, [])

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 overflow-auto p-8">
      <h2 className="text-xl font-semibold">Middleware</h2>
      <section>
        <p className="mb-2 text-sm text-muted-foreground">
          Every model call and tool call passes through these, in this order. Deep agents adds its
          own (files, subagents, skills, memory) after ours.
        </p>
        <ol className="space-y-1 text-sm">
          {names.map((name, i) => (
            <li key={name + i} className="flex gap-3 rounded-md border border-border px-3 py-1.5">
              <span className="w-5 font-mono text-muted-foreground">{i + 1}</span>
              <span className="font-mono">{name}</span>
            </li>
          ))}
        </ol>
      </section>
      {/* Lesson 29: traces go to LangSmith only when you turn this on. */}
      <section className="rounded-lg border border-border p-4 text-sm">
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            disabled={!tracing?.hasKey}
            checked={tracing?.enabled ?? false}
            onChange={(e) => void window.forge.tracing.set(e.target.checked).then(setTracing)}
          />
          <span className="font-medium">Send traces to LangSmith</span>
        </label>
        <p className="mt-1 text-muted-foreground">
          {tracing?.hasKey
            ? 'Each run is recorded in your LangSmith project, with its messages and tool calls.'
            : 'Set LANGSMITH_API_KEY in .env.local to turn this on.'}
        </p>
      </section>
      <section>
        <h3 className="mb-2 font-medium">Audit log</h3>
        <p className="mb-2 text-sm text-muted-foreground">
          One line per tool call. Arguments and results are never logged.
        </p>
        <table className="w-full text-left text-sm">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-1 font-normal">Time</th>
              <th className="py-1 font-normal">Tool</th>
              <th className="py-1 font-normal">Duration</th>
              <th className="py-1 font-normal">Result</th>
            </tr>
          </thead>
          <tbody className="font-mono text-xs">
            {audit.map((e, i) => (
              <tr key={i} className="border-t border-border">
                <td className="py-1">{new Date(e.time).toLocaleTimeString()}</td>
                <td className="py-1">{e.tool}</td>
                <td className="py-1">{e.ms} ms</td>
                <td className={`py-1 ${e.ok ? 'text-success' : 'text-destructive'}`}>
                  {e.ok ? 'ok' : (e.error ?? 'error')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {audit.length === 0 && <p className="text-sm text-muted-foreground">No tool calls yet.</p>}
      </section>
    </main>
  )
}
