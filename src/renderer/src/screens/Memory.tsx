import { useEffect, useState } from 'react'

// The Memory screen: everything the agent remembers about you, in one file you can
// read, edit, or wipe.
export function Memory(): React.JSX.Element {
  const [text, setText] = useState('')
  const [saved, setSaved] = useState('')

  // Load now, and again whenever the window gets focus, since the agent may have written.
  useEffect(() => {
    const load = (): void =>
      void window.forge.memory.read().then((t) => {
        setText(t)
        setSaved(t)
      })
    load()
    window.addEventListener('focus', load)
    return () => window.removeEventListener('focus', load)
  }, [])

  async function save(): Promise<void> {
    await window.forge.memory.write(text)
    setSaved(text)
  }

  async function forget(): Promise<void> {
    const fresh = await window.forge.memory.reset()
    setText(fresh)
    setSaved(fresh)
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 overflow-hidden p-8">
      <h2 className="text-xl font-semibold">Memory</h2>
      <p className="text-sm text-muted-foreground">
        What Forge remembers across every chat. It reads this when a chat starts and updates it as
        it learns. Your changes apply to new chats.
      </p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="min-h-0 flex-1 resize-none rounded-2xl border border-border bg-card p-5 font-mono text-sm outline-none"
      />
      <div className="flex gap-2">
        <button
          onClick={() => void save()}
          disabled={text === saved}
          className="rounded-lg bg-primary px-4 py-1.5 text-sm text-primary-foreground disabled:opacity-50"
        >
          Save
        </button>
        <button
          onClick={() => void forget()}
          className="rounded-lg bg-destructive/20 px-4 py-1.5 text-sm"
        >
          Forget everything
        </button>
        <button
          onClick={() => void window.forge.memory.openFolder()}
          className="ml-auto rounded-lg bg-muted px-4 py-1.5 text-sm"
        >
          Open folder
        </button>
      </div>
    </main>
  )
}
