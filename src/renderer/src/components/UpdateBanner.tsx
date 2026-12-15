import { useEffect, useState } from 'react'
import type { UpdateState } from '../../../shared/ipc'

// Lesson 31: a quiet line at the top when a new version is ready. Nothing restarts
// unless the user asks: a run in progress is never cut off by an update.
export function UpdateBanner(): React.JSX.Element | null {
  const [update, setUpdate] = useState<UpdateState | null>(null)
  useEffect(() => window.forge.updates.onState(setUpdate), [])
  if (!update) return null
  return (
    <div className="flex items-center gap-3 border-b border-border bg-muted px-5 py-1.5 text-sm">
      {update.state === 'downloading' ? (
        <span>Downloading Forge Agent {update.version}…</span>
      ) : (
        <>
          <span>Forge Agent {update.version} is ready.</span>
          <button
            className="font-medium text-primary"
            onClick={() => window.forge.updates.install()}
          >
            Restart to update
          </button>
        </>
      )}
    </div>
  )
}
