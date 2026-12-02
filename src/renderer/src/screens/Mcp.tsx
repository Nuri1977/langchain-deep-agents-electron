import { useEffect, useState } from 'react'
import type { McpServerStatus } from '../../../shared/ipc'

const STATE = {
  connected: 'bg-success/20 text-success',
  error: 'bg-destructive/20 text-destructive',
  off: 'bg-muted text-muted-foreground'
} as const

// The MCP screen: every server, its state, its tools, and a switch.
export function Mcp(): React.JSX.Element {
  const [servers, setServers] = useState<McpServerStatus[]>([])
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    void window.forge.mcp.status().then(setServers)
  }, [])

  async function toggle(server: McpServerStatus): Promise<void> {
    setBusy(server.name)
    setServers(await window.forge.mcp.setEnabled(server.name, !server.enabled))
    setBusy(null)
  }

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 overflow-auto p-8">
      <h2 className="text-xl font-semibold">MCP servers</h2>
      {servers.map((server) => (
        <section key={server.name} className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-3">
            <h3 className="font-medium">{server.label}</h3>
            <span className={`rounded-full px-2 py-0.5 font-mono text-xs ${STATE[server.state]}`}>
              {busy === server.name ? 'connecting…' : server.state}
            </span>
            <button
              onClick={() => void toggle(server)}
              disabled={busy !== null}
              className="ml-auto rounded-lg bg-muted px-4 py-1.5 text-sm"
            >
              {server.enabled ? 'Disable' : 'Enable'}
            </button>
          </div>
          <ul className="mt-3 flex flex-wrap gap-2">
            {server.tools.map((name) => (
              <li key={name} className="rounded-full bg-muted px-3 py-1 font-mono text-xs">
                {name}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  )
}
