import { useState } from 'react'
import type { AssembledToolCall } from '@langchain/react'

// MCP tools reply with content blocks; show their text, or JSON for anything else.
function show(value: unknown): string {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) {
    const text = value
      .map((b) => (b && typeof b === 'object' && 'text' in b ? b.text : ''))
      .join('\n')
    if (text.trim()) return text
  }
  return JSON.stringify(value, null, 2)
}

function evalCode(input: unknown): string {
  const code = (input as { code?: unknown })?.code
  return typeof code === 'string' ? code : JSON.stringify(input, null, 2)
}

const BADGE = {
  running: 'bg-primary/20 text-primary',
  finished: 'bg-success/20 text-success',
  error: 'bg-destructive/20 text-destructive'
} as const

// One live card per tool call: running, then finished or error.
export function ToolCard({ call }: { call: AssembledToolCall }): React.JSX.Element {
  const [open, setOpen] = useState(false)

  return (
    <div className="w-full rounded-xl border border-border bg-card text-sm">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left"
      >
        <span className={`rounded-full px-2 py-0.5 font-mono text-xs ${BADGE[call.status]}`}>
          {call.status === 'running' ? 'running…' : call.status}
        </span>
        {/* MCP tool names start with their server: docs_…, local_… */}
        <span className="font-mono font-medium">{call.name}</span>
        <span className="ml-auto text-xs text-muted-foreground">{open ? 'hide' : 'details'}</span>
      </button>
      {open && (
        <div className="space-y-2 border-t border-border px-3 py-2">
          <pre className="max-h-40 overflow-auto whitespace-pre-wrap font-mono text-xs">
            {/* Lesson 14: eval's input is a program, so show it as code. */}
            {call.name === 'eval' ? evalCode(call.input) : JSON.stringify(call.input, null, 2)}
          </pre>
          {call.status !== 'running' && (
            <pre className="max-h-60 overflow-auto whitespace-pre-wrap font-mono text-xs text-muted-foreground">
              {call.status === 'error' ? call.error : show(call.output)}
            </pre>
          )}
        </div>
      )}
    </div>
  )
}
