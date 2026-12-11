import { ipcMain, type WebContents } from 'electron'
import type { StateSnapshot } from '@langchain/langgraph'
import { IPC, type ActiveRun, type ProtocolEnvelope } from '../../shared/ipc'
import { loadSettings } from '../settings'
import { touchThread } from '../threads'
import { agentFor } from './ipc'

// One running run per thread, so Stop knows what to abort.
const running = new Map<string, AbortController>()
// Every event of each running run, so a reloaded window can rejoin it.
const active = new Map<string, ActiveRun>()

// Messages are classes in the main process. On the wire the window wants
// plain objects: { type: 'human' | 'ai' | 'tool', content, id, ... }.
const MESSAGE_TYPES: Record<string, string> = {
  HumanMessage: 'human',
  AIMessage: 'ai',
  AIMessageChunk: 'ai',
  ToolMessage: 'tool',
  SystemMessage: 'system'
}

function toWire<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (_key, v) => {
      if (v?.lc === 1 && v.type === 'constructor' && v.id?.[1] === 'messages') {
        return { type: MESSAGE_TYPES[v.id[2]] ?? 'ai', ...v.kwargs }
      }
      return v
    })
  )
}

// The text of the first message in a run's input, for the thread title.
function firstText(input: unknown): string {
  const first = (input as { messages?: { content?: unknown }[] })?.messages?.[0]?.content
  if (typeof first === 'string') return first
  // Lesson 11: a message with attachments is a list of blocks. Use its text block.
  const text = Array.isArray(first) ? first.find((b) => b?.type === 'text') : undefined
  return text?.text ?? ''
}

function startRun(sender: WebContents, threadId: string, runId: string, input: unknown): void {
  const controller = new AbortController()
  running.get(threadId)?.abort()
  running.set(threadId, controller)

  const agent = agentFor(loadSettings().model, false)
  const config = { configurable: { thread_id: threadId }, signal: controller.signal }
  const live: ActiveRun = { runId, events: [] }
  active.set(threadId, live)
  touchThread(threadId, firstText(input))

  void (async () => {
    let failed = false
    try {
      // v3 event streaming speaks the same protocol as the Agent Server.
      const run = await agent.streamEvents(input as never, { version: 'v3', ...config })
      for await (const event of run) {
        if (sender.isDestroyed()) break
        const envelope: ProtocolEnvelope = { threadId, runId, event: toWire(event) as never }
        live.events.push(envelope.event)
        sender.send(IPC.protocolEvent, envelope)
      }
    } catch (err) {
      failed = !controller.signal.aborted
      if (failed) console.error('[protocol] run failed', err)
    } finally {
      if (running.get(threadId) === controller) running.delete(threadId)
      if (active.get(threadId) === live) active.delete(threadId)
      // A stopped or failed run never reports its own end, so we close it for the window.
      if ((failed || controller.signal.aborted) && !sender.isDestroyed()) {
        sender.send(IPC.protocolEvent, {
          threadId,
          runId,
          event: {
            type: 'event',
            method: 'lifecycle',
            params: {
              namespace: [],
              timestamp: Date.now(),
              data: { event: failed ? 'failed' : 'interrupted' }
            }
          }
        } satisfies ProtocolEnvelope)
      }
    }
  })()
}

export function registerProtocolHandlers(): void {
  // Commands from the window: the same shape the Agent Server receives over HTTP.
  ipcMain.handle(IPC.protocolCommand, (event, threadId: string, runId: string, command) => {
    if (command.method === 'run.start') {
      startRun(event.sender, threadId, runId, command.params.input)
      return { type: 'success', id: command.id, result: { run_id: runId } }
    }
    return {
      type: 'error',
      id: command.id,
      error: 'unknown_command',
      message: `${command.method} is not supported over IPC`
    }
  })

  // Hydration: the latest checkpoint for a thread.
  ipcMain.handle(IPC.protocolState, async (_event, threadId: string) => {
    const agent = agentFor(loadSettings().model, false)
    const state: StateSnapshot = await agent.getState({ configurable: { thread_id: threadId } })
    if (!state.config.configurable?.checkpoint_id) return null
    // While a run is going, report it as active, so the window rejoins it.
    const next = active.has(threadId) && state.next.length === 0 ? ['model_request'] : state.next
    return toWire({
      values: state.values,
      next,
      checkpoint: { checkpoint_id: state.config.configurable.checkpoint_id }
    })
  })

  ipcMain.on(IPC.protocolCancel, (_event, threadId: string) => running.get(threadId)?.abort())

  // Rejoin: the running run's events so far, or null when the thread is idle.
  ipcMain.handle(IPC.protocolAttach, (_event, threadId: string) => active.get(threadId) ?? null)
}
