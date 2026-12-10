import { useEffect, useState } from 'react'
import type { PermissionSettings } from '../../../shared/ipc'

// The Permissions screen: which paths the agent may never touch, and whether it may write.
export function Permissions(): React.JSX.Element {
  const [rules, setRules] = useState<PermissionSettings | null>(null)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void window.forge.permissions.get().then(setRules)
  }, [])

  // Save a new set of rules. The main process checks the paths and rebuilds the agents.
  async function save(next: PermissionSettings): Promise<void> {
    try {
      setRules(await window.forge.permissions.set(next))
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  if (!rules) return <main className="flex-1 p-8 text-sm text-muted-foreground">Loading…</main>

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 overflow-auto p-8">
      <h2 className="text-xl font-semibold">Permissions</h2>
      <p className="text-sm text-muted-foreground">
        Rules are checked in order, and the first match wins. A path no rule matches is allowed.
      </p>

      <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={rules.readOnly}
            onChange={(e) => void save({ ...rules, readOnly: e.target.checked })}
          />
          <span>Workspace is read-only: the agent can read it, but not write to it</span>
        </label>
      </section>

      <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <h3 className="font-medium">Protected paths</h3>
        <p className="text-sm text-muted-foreground">
          The agent can neither read nor write these. Patterns can use ** for any depth.
        </p>
        <ul className="space-y-2">
          {rules.protected.map((pattern) => (
            <li key={pattern} className="flex items-center gap-3 font-mono text-sm">
              <span className="truncate">{pattern}</span>
              <button
                onClick={() =>
                  void save({ ...rules, protected: rules.protected.filter((p) => p !== pattern) })
                }
                className="ml-auto rounded-lg bg-muted px-3 py-1 text-xs"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            const pattern = draft.trim()
            if (!pattern) return
            setDraft('')
            void save({ ...rules, protected: [...rules.protected, pattern] })
          }}
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="/workspace/private/**"
            className="flex-1 rounded-lg border border-border bg-background px-3 py-1.5 font-mono text-sm"
          />
          <button className="rounded-lg bg-primary px-4 py-1.5 text-sm text-primary-foreground">
            Add
          </button>
        </form>
        {error && <p className="text-sm text-destructive">{error}</p>}
      </section>
    </main>
  )
}
