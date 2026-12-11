import { useEffect, useState } from 'react'

// The system prompt and tool schemas alone are several thousand tokens, so keep the
// smallest choice above them.
const CHOICES = [10_000, 32_000, 170_000]

// Lesson 18: how full the context is, against the point where it gets summarized.
// `used` is the input tokens of the latest model call: the whole context it saw.
export function ContextMeter({ used }: { used: number }): React.JSX.Element {
  const [limit, setLimit] = useState(170_000)

  useEffect(() => {
    void window.forge.compact.get().then(setLimit)
  }, [])

  const share = Math.min(1, used / limit)
  return (
    <div className="flex items-center gap-3 py-2 font-mono text-xs text-muted-foreground">
      <span>context</span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full ${share > 0.85 ? 'bg-destructive' : 'bg-primary'}`}
          style={{ width: `${share * 100}%` }}
        />
      </div>
      <span>
        {used.toLocaleString()} / {limit.toLocaleString()}
      </span>
      <select
        value={limit}
        onChange={(e) => void window.forge.compact.set(Number(e.target.value)).then(setLimit)}
        className="rounded bg-muted px-1"
        aria-label="Compact at"
      >
        {CHOICES.map((n) => (
          <option key={n} value={n}>
            compact at {n.toLocaleString()}
          </option>
        ))}
      </select>
    </div>
  )
}
