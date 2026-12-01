import { useState } from 'react'
import type { PingResult } from '../../shared/ipc'
import { ThemeToggle } from './components/ThemeToggle'
import { useTheme } from './lib/use-theme'

export default function App(): React.JSX.Element {
  const { state, setTheme } = useTheme()
  const [ping, setPing] = useState<PingResult | null>(null)

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-14 items-center justify-between border-b border-border bg-card px-5">
        <div className="flex items-center gap-3">
          <div className="size-3 rounded-full bg-primary" />
          <h1 className="text-lg font-semibold">Forge Agent</h1>
        </div>
        <ThemeToggle value={state?.setting} onChange={setTheme} />
      </header>

      <main className="flex flex-1 items-center justify-center p-8">
        <section className="w-full max-w-xl rounded-2xl border border-border bg-card p-8">
          <p className="text-sm text-muted-foreground">Renderer → preload → main</p>
          <h2 className="mt-1 text-2xl font-semibold">Hello from the renderer</h2>

          <button
            onClick={async () => setPing(await window.forge.ping())}
            className="mt-6 rounded-lg bg-primary px-5 py-2.5 font-medium text-primary-foreground hover:opacity-90"
          >
            Ping the main process
          </button>

          {ping && (
            <div className="mt-6 rounded-xl bg-muted p-4 font-mono text-sm">
              <p className="text-success">{ping.message}</p>
              <p className="mt-2 text-muted-foreground">
                Node {ping.versions.node} · Electron {ping.versions.electron} · Chrome{' '}
                {ping.versions.chrome}
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
