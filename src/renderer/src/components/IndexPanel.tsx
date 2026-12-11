import { useEffect, useState } from 'react'
import type { IndexStatus } from '../../../shared/ipc'

// Lesson 17: how much of the workspace is searchable, and a button to index it again.
export function IndexPanel(): React.JSX.Element {
  const [status, setStatus] = useState<IndexStatus | null>(null)

  useEffect(() => {
    void window.forge.index.status().then(setStatus)
    return window.forge.index.onChanged(setStatus)
  }, [])

  if (!status) return <div />
  return (
    <div className="space-y-2 rounded-xl border border-border p-3 text-xs">
      <div className="flex items-center gap-2">
        <span className="font-medium">Search index</span>
        <button
          onClick={() => void window.forge.index.run()}
          disabled={status.indexing}
          className="ml-auto rounded-lg bg-primary px-3 py-1 text-primary-foreground disabled:opacity-50"
        >
          {status.indexing ? 'Indexing…' : 'Index workspace'}
        </button>
      </div>
      <div className="font-mono text-muted-foreground">
        {status.files} files · {status.chunks} chunks
      </div>
      {status.error && <p className="text-destructive">{status.error}</p>}
    </div>
  )
}
