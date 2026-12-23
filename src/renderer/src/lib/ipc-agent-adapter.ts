import type { AgentServerAdapter } from '@langchain/react'
import type { ProtocolEnvelope } from '../../../shared/ipc'

type Event = ProtocolEnvelope['event']
type Filter = { channels: string[]; namespaces?: string[][]; depth?: number }

// A tiny async queue: push from IPC, pull from `for await`.
class Queue<T> {
  private items: T[] = []
  private waiting: ((r: IteratorResult<T>) => void)[] = []
  private closed = false
  push(item: T): void {
    const next = this.waiting.shift()
    if (next) next({ value: item, done: false })
    else this.items.push(item)
  }
  close(): void {
    this.closed = true
    for (const next of this.waiting.splice(0)) next({ value: undefined, done: true })
  }
  [Symbol.asyncIterator](): AsyncIterator<T> {
    return {
      next: () => {
        if (this.items.length) return Promise.resolve({ value: this.items.shift()!, done: false })
        if (this.closed) return Promise.resolve({ value: undefined, done: true })
        return new Promise((resolve) => this.waiting.push(resolve))
      },
      return: () => {
        this.close()
        return Promise.resolve({ value: undefined, done: true })
      }
    }
  }
}

// Does this event belong to a subscription? Channel first, then namespace.
function matches(event: Event, filter: Filter): boolean {
  // Lesson 25: approval requests are sent as "input.requested" on the "input" channel.
  const channel = event.method === 'input.requested' ? 'input' : event.method
  if (!filter.channels.includes(channel)) return false
  if (!filter.namespaces?.length) return true
  const ns = event.params.namespace
  return filter.namespaces.some(
    (prefix) =>
      prefix.every((part, i) => ns[i] === part) &&
      (filter.depth == null || ns.length - prefix.length <= filter.depth)
  )
}

// useStream's transport, backed by window.forge instead of HTTP.
export class IpcAgentAdapter implements AgentServerAdapter {
  threadId = ''
  private runId = ''
  private seq = 0
  private buffer: Event[] = [] // replayed to every new subscription
  private streams = new Set<{ filter: Filter; queue: Queue<Event> }>()
  private unsubscribe = window.forge.protocol.onEvent((envelope) => this.receive(envelope))

  // useStream asks for a saved thread's state before it binds the thread,
  // so the adapter starts with the thread it's opened for.
  constructor(threadId: string | null = null) {
    this.threadId = threadId ?? ''
  }

  setThreadId(threadId: string): void {
    this.threadId = threadId
  }

  // No handshake: the IPC channel is always open.
  async open(): Promise<void> {
    return
  }

  // Commands go to the main process, exactly as they would go to the server.
  async send(command: { id: number; method: string; params?: unknown }): Promise<never> {
    if (command.method === 'run.start') {
      // A new run: name it here, so its first events are never dropped.
      this.runId = crypto.randomUUID()
      this.buffer = []
    }
    return (await window.forge.protocol.send(this.threadId, this.runId, command)) as never
  }

  events(): AsyncIterable<never> {
    return new Queue<never>()
  }

  // One filtered event stream per subscription, starting with a replay.
  openEventStream(filter: Filter): {
    events: AsyncIterable<never>
    ready: Promise<void>
    close: () => void
  } {
    const stream = { filter, queue: new Queue<Event>() }
    for (const event of this.buffer) if (matches(event, filter)) stream.queue.push(event)
    this.streams.add(stream)
    return {
      events: stream.queue as AsyncIterable<never>,
      ready: Promise.resolve(),
      close: () => {
        this.streams.delete(stream)
        stream.queue.close()
      }
    }
  }

  // Load a thread. If a run is still going in the main process
  // (say, after a window reload), rejoin it: replay what it sent so far.
  async getState<StateType>(): Promise<{ values: StateType } | null> {
    const threadId = this.threadId
    if (!threadId) return null
    const [state, live] = await Promise.all([
      window.forge.protocol.state(threadId),
      window.forge.protocol.attach(threadId)
    ])
    if (live && live.runId !== this.runId) {
      this.runId = live.runId
      this.buffer = []
      for (const event of live.events) this.receive({ threadId, runId: live.runId, event })
    }
    return state as { values: StateType } | null
  }

  // Stop: abort the run in the main process.
  cancel(): void {
    if (this.threadId) window.forge.protocol.cancel(this.threadId)
  }

  async close(): Promise<void> {
    this.unsubscribe()
    for (const stream of this.streams) stream.queue.close()
    this.streams.clear()
  }

  private receive({ threadId, runId, event }: ProtocolEnvelope): void {
    if (threadId !== this.threadId || runId !== this.runId) return
    // Number events per thread, so ids stay unique across runs.
    const numbered = { ...event, seq: this.seq, event_id: String(this.seq++) }
    this.buffer.push(numbered)
    for (const { filter, queue } of this.streams)
      if (matches(numbered, filter)) queue.push(numbered)
  }
}
