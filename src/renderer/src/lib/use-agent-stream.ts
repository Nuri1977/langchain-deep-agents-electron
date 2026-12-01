import { useCallback, useEffect, useRef, useState } from 'react'
import type { AgentEvent } from '../../../shared/ipc'

export interface ToolActivity {
  id: string
  name: string
  done: boolean
  output?: string
}

type Status = 'idle' | 'running' | 'done' | 'cancelled' | 'error'

function describe(e: AgentEvent): string {
  if (e.type === 'token') return `token  "${e.text.slice(0, 32).replace(/\n/g, ' ')}"`
  if (e.type === 'tool-start') return `tool → ${e.name}(${JSON.stringify(e.args)})`
  if (e.type === 'tool-end') return `tool ✓ ${e.name}: ${e.output.slice(0, 40)}`
  if (e.type === 'done') return `done in ${e.seconds.toFixed(1)}s`
  return e.type
}

export function useAgentStream() {
  const runId = useRef<string | null>(null)
  const [text, setText] = useState('')
  const [tools, setTools] = useState<ToolActivity[]>([])
  const [log, setLog] = useState<string[]>([])
  const [status, setStatus] = useState<Status>('idle')
  const [summary, setSummary] = useState('')

  useEffect(
    () =>
      window.forge.agent.onEvent((e) => {
        if (e.runId !== runId.current) return // ignore events from older runs
        setLog((lines) => [...lines, describe(e)].slice(-9))
        if (e.type === 'token') setText((t) => t + e.text)
        if (e.type === 'tool-start')
          setTools((ts) => [...ts, { id: e.id, name: e.name, done: false }])
        if (e.type === 'tool-end')
          setTools((ts) =>
            ts.map((t) => (t.id === e.id ? { ...t, done: true, output: e.output } : t))
          )
        if (e.type === 'done') {
          setStatus('done')
          setSummary(`${e.model} · ${e.seconds.toFixed(1)}s`)
        }
        if (e.type === 'cancelled') setStatus('cancelled')
        if (e.type === 'error') {
          setStatus('error')
          setText((t) => t || e.message)
        }
      }),
    []
  )

  const start = useCallback((message: string) => {
    const id = crypto.randomUUID()
    runId.current = id
    setText('')
    setTools([])
    setLog([])
    setSummary('')
    setStatus('running')
    window.forge.agent.stream({ runId: id, message })
  }, [])

  const stop = useCallback(() => {
    if (runId.current) window.forge.agent.cancel(runId.current)
  }, [])

  return { text, tools, log, status, summary, start, stop }
}
