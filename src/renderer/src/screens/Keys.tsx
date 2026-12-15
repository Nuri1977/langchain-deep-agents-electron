import { useEffect, useState } from 'react'
import type { KeyName, KeyStatus, TransportSettings } from '../../../shared/ipc'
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
  // Lesson 33: Local or Hosted.
  const [transport, setTransport] = useState<TransportSettings | null>(null)
  const [url, setUrl] = useState('')

  useEffect(() => {
    void window.forge.keys.status().then(setKeys)
    void window.forge.transport.get().then((t) => {
      setTransport(t)
      setUrl(t.hostedUrl ?? '')
    })
  }, [])

  async function chooseTransport(next: 'local' | 'hosted'): Promise<void> {
    try {
      setTransport(await window.forge.transport.set(next, url))
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message.replace(/^.*Error: /, '') : String(err))
    }
  }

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
      {/* Lesson 33: where the agent runs. Hosted uses the agent in mda/, deployed to LangSmith. */}
      {transport && (
        <section className="space-y-2 rounded-lg border border-border p-4 text-sm">
          <div className="flex items-center gap-2">
            <span className="font-medium">Where the agent runs</span>
            <div className="ml-auto flex gap-1">
              {(['local', 'hosted'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => void chooseTransport(t)}
                  disabled={t === 'hosted' && (!transport.hasKey || !url.trim())}
                  className={`rounded-md px-3 py-1 capitalize ${transport.transport === t ? 'bg-muted font-medium' : 'text-muted-foreground'}`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Deployment URL from mda deploy (https://…)"
            className="w-full rounded-md border border-border bg-background px-2 py-1"
          />
          <p className="text-muted-foreground">
            {transport.hasKey
              ? 'Hosted runs use your LangSmith key, which stays in the main process.'
              : 'Save a LangSmith key below to use the hosted agent.'}
          </p>
        </section>
      )}
      {keys.map(({ name, set }) => (
        <section key={name} className="space-y-2 rounded-lg border border-border p-4 text-sm">
          <div className="flex items-center gap-2">
            <span className="font-medium">{LABEL[name]}</span>
            <span className={set ? 'text-success' : 'text-muted-foreground'}>
              {set ? 'Saved' : 'Not set'}
            </span>
            {results[name] && (
              <span className="ml-auto text-muted-foreground">{results[name]}</span>
            )}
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
