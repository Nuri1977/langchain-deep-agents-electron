import { useEffect, useState } from 'react'
import type { KeyName, KeyStatus } from '../../../shared/ipc'
import { Button } from '../components/ui/button'

const LABEL: Record<KeyName, string> = {
  GOOGLE_API_KEY: 'Gemini',
  NVIDIA_API_KEY: 'NVIDIA',
  LANGSMITH_API_KEY: 'LangSmith (optional, for tracing)',
  TAVILY_API_KEY: 'Tavily (optional, web search for research)'
}

// Lesson 30: where a packaged app gets its keys. Each key is encrypted by the operating
// system and kept by the main process. This screen can set, test and clear a key; it can
// never show one, because the window never receives it.
export function Keys(): React.JSX.Element {
  const [keys, setKeys] = useState<KeyStatus[]>([])
  const [drafts, setDrafts] = useState<Partial<Record<KeyName, string>>>({})
  const [results, setResults] = useState<Partial<Record<KeyName, string>>>({})
  const [error, setError] = useState<string | null>(null)

  useEffect(() => void window.forge.keys.status().then(setKeys), [])

  async function save(name: KeyName): Promise<void> {
    const value = drafts[name]?.trim()
    if (!value) return
    try {
      setKeys(await window.forge.keys.set(name, value))
      setDrafts((d) => ({ ...d, [name]: '' })) // the field forgets it at once
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message.replace(/^.*Error: /, '') : String(err))
    }
  }

  async function test(name: KeyName): Promise<void> {
    setResults((r) => ({ ...r, [name]: 'Testing…' }))
    const { message } = await window.forge.keys.test(name)
    setResults((r) => ({ ...r, [name]: message }))
  }

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 overflow-auto p-8">
      <h2 className="text-xl font-semibold">API keys</h2>
      <p className="text-sm text-muted-foreground">
        Keys are encrypted by your operating system and never shown again once saved.
      </p>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {keys.map(({ name, set }) => (
        <section key={name} className="space-y-2 rounded-lg border border-border p-4 text-sm">
          <div className="flex items-center gap-2">
            <span className="font-medium">{LABEL[name]}</span>
            <span className={set ? 'text-success' : 'text-muted-foreground'}>{set ? 'Saved' : 'Not set'}</span>
            {results[name] && <span className="ml-auto text-muted-foreground">{results[name]}</span>}
          </div>
          <div className="flex gap-2">
            <input
              type="password"
              autoComplete="off"
              placeholder={set ? 'Paste a new key to replace it' : 'Paste your key'}
              value={drafts[name] ?? ''}
              onChange={(e) => setDrafts((d) => ({ ...d, [name]: e.target.value }))}
              className="min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-1"
            />
            <Button size="sm" onClick={() => void save(name)}>
              Save
            </Button>
            <Button size="sm" variant="outline" disabled={!set} onClick={() => void test(name)}>
              Test
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={!set}
              onClick={() => void window.forge.keys.clear(name).then(setKeys)}
            >
              Clear
            </Button>
          </div>
        </section>
      ))}
    </main>
  )
}
