import { useEffect, useState } from 'react'
import type { SandboxStatus } from '../../../shared/ipc'

// The Sandbox screen: turn the Docker sandbox on or off, and watch what the agent runs.
export function Sandbox(): React.JSX.Element {
  const [status, setStatus] = useState<SandboxStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [interpreter, setInterpreter] = useState(true) // Lesson 14

  // Load now, and again every time the agent runs a command.
  useEffect(() => {
    const load = (): void => void window.forge.sandbox.status().then(setStatus)
    load()
    void window.forge.interpreter.get().then(setInterpreter)
    return window.forge.sandbox.onChanged(load)
  }, [])

  async function toggle(enabled: boolean): Promise<void> {
    setBusy(true) // starting a container takes a moment
    setStatus(await window.forge.sandbox.set(enabled))
    setBusy(false)
  }

  if (!status) return <main className="flex-1 p-8 text-sm text-muted-foreground">Loading…</main>

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 overflow-auto p-8">
      <h2 className="text-xl font-semibold">Sandbox</h2>
      <p className="text-sm text-muted-foreground">
        The agent runs code in a Docker container with no network, never on this computer.
      </p>

      <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={status.enabled}
            disabled={busy}
            onChange={(e) => void toggle(e.target.checked)}
          />
          <span>Let the agent run code in a sandbox</span>
        </label>
        <div className="font-mono text-xs text-muted-foreground">
          {busy
            ? 'Starting…'
            : status.id
              ? `Running · ${status.id} · ${status.image}`
              : status.dockerReady
                ? 'Stopped'
                : 'Docker is not running'}
        </div>
        {status.error && <p className="text-sm text-destructive">{status.error}</p>}
      </section>

      {/* Lesson 14: code that composes tools, inside the agent loop. */}
      <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={interpreter}
            onChange={(e) =>
              void window.forge.interpreter.set(e.target.checked).then(setInterpreter)
            }
          />
          <span>Let the agent compose tools with JavaScript</span>
        </label>
        <div className="font-mono text-xs text-muted-foreground">
          QuickJS in WebAssembly · tools inside: read_file, get_weather
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="font-medium">Commands</h3>
        {status.history.length === 0 && (
          <p className="text-sm text-muted-foreground">No commands yet</p>
        )}
        {status.history.map((run, i) => (
          <div key={i} className="overflow-hidden rounded-xl border border-border">
            <div className="flex items-center gap-3 bg-muted px-4 py-2 font-mono text-sm">
              <span className="truncate">$ {run.command}</span>
              <span
                className={`ml-auto rounded px-2 text-xs ${run.exitCode === 0 ? 'bg-success/20' : 'bg-destructive/20'}`}
              >
                exit {run.exitCode}
              </span>
            </div>
            <pre className="max-h-48 overflow-auto whitespace-pre-wrap p-4 font-mono text-xs">
              {run.output || '(no output)'}
            </pre>
          </div>
        ))}
      </section>
    </main>
  )
}
