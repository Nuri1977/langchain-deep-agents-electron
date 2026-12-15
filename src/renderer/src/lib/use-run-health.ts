import { useEffect, useState } from 'react'

// Lesson 27: two things the chat should say out loud instead of going quiet:
// the computer is offline, and the last run failed (with the reason the main process gave).
export function useRunHealth(threadId: string | null): {
  online: boolean
  runError: string | null
  clearError: () => void
} {
  const [online, setOnline] = useState(navigator.onLine)
  const [runError, setRunError] = useState<string | null>(null)

  useEffect(() => {
    const up = (): void => setOnline(true)
    const down = (): void => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])

  useEffect(
    () =>
      window.forge.protocol.onEvent(({ threadId: id, event }) => {
        if (id !== threadId || event.method !== 'lifecycle' || event.params.namespace.length) return
        const data = event.params.data as { event?: string; error?: string }
        if (data.event === 'failed') setRunError(data.error || 'The run failed.')
        if (data.event === 'running') setRunError(null)
      }),
    [threadId]
  )

  return { online, runError, clearError: () => setRunError(null) }
}
