import { useEffect, useState } from 'react'
import type { ThreadInfo } from '../../../shared/ipc'

interface ThreadSidebarProps {
  selected: string | null
  onSelect: (threadId: string | null) => void
}

export function ThreadSidebar({ selected, onSelect }: ThreadSidebarProps): React.JSX.Element {
  const [threads, setThreads] = useState<ThreadInfo[]>([])
  const [editing, setEditing] = useState<string | null>(null)
  // Lesson 30: threads that paused for an approval, even before a restart.
  const [paused, setPaused] = useState<Set<string>>(new Set())

  // Load the list, and reload it whenever the main process says it changed.
  useEffect(() => {
    const load = (): void => {
      void window.forge.threads.list().then(setThreads)
      void window.forge.threads.paused().then((ids) => setPaused(new Set(ids)))
    }
    load()
    return window.forge.threads.onChange(load)
  }, [])

  async function remove(id: string): Promise<void> {
    await window.forge.threads.remove(id)
    if (id === selected) onSelect(null)
  }

  return (
    <aside className="flex w-64 shrink-0 flex-col gap-1 border-r border-border bg-card p-3">
      <button
        onClick={() => onSelect(null)}
        className="mb-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"
      >
        + New chat
      </button>
      {threads.map((thread) => (
        <div
          key={thread.id}
          className={`group flex items-center gap-1 rounded-md px-2 py-1.5 text-sm ${
            thread.id === selected ? 'bg-muted font-medium' : 'text-muted-foreground'
          }`}
        >
          {editing === thread.id ? (
            <input
              autoFocus
              defaultValue={thread.title}
              onBlur={(e) => {
                void window.forge.threads.rename(thread.id, e.target.value)
                setEditing(null)
              }}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              className="min-w-0 flex-1 rounded bg-background px-1 outline-none"
            />
          ) : (
            <button
              onClick={() => onSelect(thread.id)}
              onDoubleClick={() => setEditing(thread.id)}
              className="min-w-0 flex-1 truncate text-left"
              title="Double-click to rename"
            >
              {paused.has(thread.id) && (
                <span
                  className="mr-1.5 inline-block size-2 rounded-full bg-primary"
                  title="Waiting for your approval"
                />
              )}
              {thread.title}
            </button>
          )}
          <button
            onClick={() => void remove(thread.id)}
            aria-label={`Delete ${thread.title}`}
            className="px-1 opacity-0 group-hover:opacity-100"
          >
            ×
          </button>
        </div>
      ))}
    </aside>
  )
}
