import { useEffect } from 'react'
import type { TodoItem } from '../../../shared/ipc'

const ICON = { pending: '○', in_progress: '◐', completed: '●' } as const
const COLOR = {
  pending: 'text-muted-foreground',
  in_progress: 'text-primary',
  completed: 'text-success line-through'
} as const

// Lesson 20: the agent's plan, live. write_todos replaces the whole list each time,
// so we only ever render the latest one.
export function TodoPanel({ todos }: { todos: TodoItem[] }): React.JSX.Element | null {
  const done = todos.filter((t) => t.status === 'completed').length

  // Mirror the progress on the taskbar or dock, and clear it when the panel goes away.
  useEffect(() => {
    window.forge.progress.set(done, todos.length)
  }, [done, todos.length])
  useEffect(() => () => window.forge.progress.set(0, 0), [])

  if (todos.length === 0) return null
  return (
    <div className="mb-2 rounded-xl border border-border bg-card p-3 text-sm">
      <div className="mb-2 flex items-center gap-3">
        <span className="font-medium">Plan</span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-success" style={{ width: `${(done / todos.length) * 100}%` }} />
        </div>
        <span className="font-mono text-xs text-muted-foreground">
          {done}/{todos.length}
        </span>
      </div>
      <ul className="space-y-1">
        {todos.map((todo, i) => (
          <li key={i} className={`flex gap-2 ${COLOR[todo.status]}`}>
            <span className="font-mono">{ICON[todo.status]}</span>
            <span>{todo.content}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
