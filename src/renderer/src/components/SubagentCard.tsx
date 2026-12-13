import { useState } from 'react'
import { AIMessage } from '@langchain/core/messages'
import {
  useMessages,
  useToolCalls,
  type AnyStream,
  type SubagentDiscoverySnapshot
} from '@langchain/react'

const BADGE = {
  running: 'bg-primary/20',
  complete: 'bg-success/20',
  error: 'bg-destructive/20',
  incomplete: 'bg-muted'
} as const

// Lesson 22: one subagent's work, live. The snapshot only says who it is and how it's
// doing; its own messages and tool calls come from selector hooks on its namespace.
export function SubagentCard({
  stream,
  subagent
}: {
  stream: AnyStream
  subagent: SubagentDiscoverySnapshot
}): React.JSX.Element {
  const [open, setOpen] = useState(true)
  const messages = useMessages(stream, subagent)
  const toolCalls = useToolCalls(stream, subagent)
  // What it's writing now, or its final output once it's done.
  const text =
    messages.filter(AIMessage.isInstance).at(-1)?.text ||
    (typeof subagent.output === 'string' ? subagent.output : '')

  return (
    <div className="my-2 overflow-hidden rounded-xl border border-border">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 bg-muted px-4 py-2 text-left text-sm"
      >
        <span className={`rounded px-2 text-xs ${BADGE[subagent.status]}`}>{subagent.status}</span>
        <span className="font-medium capitalize">{subagent.name}</span>
        <span className="ml-auto font-mono text-xs text-muted-foreground">
          {toolCalls.length} tool call{toolCalls.length === 1 ? '' : 's'}
        </span>
      </button>
      {open && (
        <div className="space-y-2 px-4 py-3 text-sm">
          {toolCalls.length > 0 && (
            <div className="flex flex-wrap gap-1 font-mono text-xs">
              {toolCalls.map((call) => (
                <span key={call.callId} className="rounded bg-muted px-2">
                  {call.name}
                </span>
              ))}
            </div>
          )}
          {text && <p className="line-clamp-6 whitespace-pre-wrap">{text}</p>}
        </div>
      )}
    </div>
  )
}
