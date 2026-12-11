import { useEffect, useRef, useState } from 'react'
import type { BrowserInfo } from '../../../shared/ipc'

// The agent's browser. The page itself is a WebContentsView drawn by the main process
// on top of this panel, so the panel's job is to say where it is.
export function BrowserPanel({ onClose }: { onClose: () => void }): React.JSX.Element {
  const area = useRef<HTMLDivElement>(null)
  const [info, setInfo] = useState<BrowserInfo>({ url: '', title: '', loading: false })

  useEffect(() => {
    void window.forge.browser.info().then(setInfo)
    return window.forge.browser.onChanged(setInfo)
  }, [])

  // Send our position now, on every resize, and null when the panel goes away.
  useEffect(() => {
    const el = area.current
    if (!el) return
    const place = (): void => {
      const r = el.getBoundingClientRect()
      window.forge.browser.place({
        x: Math.round(r.x),
        y: Math.round(r.y),
        width: Math.round(r.width),
        height: Math.round(r.height)
      })
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(el)
    window.addEventListener('resize', place)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', place)
      window.forge.browser.place(null)
    }
  }, [])

  return (
    <aside className="flex w-1/2 flex-col border-l border-border">
      <div className="flex items-center gap-2 border-b border-border px-4 py-2 font-mono text-xs">
        <span className={info.loading ? 'text-primary' : 'text-success'}>●</span>
        <span className="truncate">{info.url || 'No page yet'}</span>
        <button onClick={onClose} className="ml-auto rounded bg-muted px-2">
          ✕
        </button>
      </div>
      <div ref={area} className="relative flex-1">
        {!info.url && (
          <p className="absolute inset-0 m-auto h-fit text-center text-sm text-muted-foreground">
            The agent&apos;s browser appears here
          </p>
        )}
      </div>
    </aside>
  )
}
