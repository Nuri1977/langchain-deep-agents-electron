import { BrowserWindow, ipcMain, Notification, type WebContents } from 'electron'
import { Command, type StateSnapshot } from '@langchain/langgraph'
import { IPC, type ActiveRun, type ProtocolEnvelope } from '../../shared/ipc'
import { loadSettings, saveSettings } from '../settings'
import { touchThread } from '../threads'
import { agentFor } from './ipc'
import { forgetHostedGraph, hostedGraph, HostedResume, resumeHosted } from './hosted'
import type { RemoteGraph } from '@langchain/langgraph/remote'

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

// Lesson 25: the root lifecycle event that ends a run. A local run reports "completed"
// even when it stopped at an interrupt, so we hold this event and check the checkpoint.
function isEnd(event: ProtocolEnvelope['event']): boolean {
  const data = event.params.data as { event?: string } | undefined
  return (
    event.method === 'lifecycle' &&
    event.params.namespace.length === 0 &&
    (data?.event === 'completed' || data?.event === 'interrupted')
  )
}

// Lesson 25: the run paused for approval. The window may be in the background, so ask for
// attention: the taskbar icon flashes, and a notification says what's waiting.
function askForAttention(sender: WebContents): void {
  const win = BrowserWindow.fromWebContents(sender)
  if (!win || win.isFocused()) return
  win.flashFrame(true)
  win.once('focus', () => win.flashFrame(false))
  if (Notification.isSupported()) {
    const note = new Notification({
      title: 'Forge Agent needs your approval',
      body: 'A tool call is waiting for you to approve, edit or reject it.'
    })
    note.on('click', () => {
      win.show()
      win.focus()
    })
    note.show()
  }
}

// Lesson 33: what runs the agent. The hosted agent when the user chose it and it's set up,
// otherwise the local one. Both stream the same v3 events and keep state per thread.
type Runner = Pick<ReturnType<typeof agentFor>, 'streamEvents' | 'getState'>
function runner(): Runner {
  return (hostedGraph() as unknown as Runner | null) ?? agentFor(loadSettings().model, false)
}

function startRun(sender: WebContents, threadId: string, runId: string, input: unknown): void {
  const controller = new AbortController()
  running.get(threadId)?.abort()
  running.set(threadId, controller)

  const agent = runner()
  const config = { configurable: { thread_id: threadId }, signal: controller.signal }
  const live: ActiveRun = { runId, events: [] }
  active.set(threadId, live)
  touchThread(threadId, firstText(input))

  void (async () => {
    let failed = false
    let message = ''
    try {
      // v3 event streaming speaks the same protocol as the Agent Server.
      const run =
        input instanceof HostedResume
          ? resumeHosted(agent as unknown as RemoteGraph, threadId, input, controller.signal)
          : await agent.streamEvents(input as never, { version: 'v3', ...config })
      const emit = (event: ProtocolEnvelope['event']): void => {
        live.events.push(event)
        sender.send(IPC.protocolEvent, { threadId, runId, event } satisfies ProtocolEnvelope)
      }
      let end: ProtocolEnvelope['event'] | null = null
      for await (const event of run) {
        if (sender.isDestroyed()) break
        const wire = toWire(event) as ProtocolEnvelope['event']
        // Lesson 25: hold the end of the run until we know whether it is really a pause.
        if (isEnd(wire)) end = wire
        // A hosted run sends its own input.requested. We build those below, for both.
        else if ((wire.method as string) !== 'input.requested') emit(wire)
      }
      // Lesson 25: the questions live in the checkpoint. The Agent Server sends one
      // input.requested event per interrupt; we build the same events from the checkpoint,
      // then report "interrupted", so useStream fills stream.interrupts as it would there.
      if (end && !sender.isDestroyed()) {
        const state: StateSnapshot = await agent.getState(config)
        const interrupts = state.tasks.flatMap((task) => task.interrupts ?? [])
        for (const interrupt of interrupts as {
          id?: string
          interrupt_id?: string
          value?: unknown
        }[]) {
          emit({
            type: 'event',
            method: 'input.requested',
            params: {
              namespace: [],
              timestamp: Date.now(),
              data: toWire({
                interrupt_id: interrupt.id ?? interrupt.interrupt_id,
                payload: interrupt.value
              })
            }
          })
        }
        if (interrupts.length === 0) emit(end)
        else {
          emit({
            ...end,
            params: {
              ...end.params,
              data: { ...(end.params.data as object), event: 'interrupted' }
            }
          } as ProtocolEnvelope['event'])
          askForAttention(sender)
        }
      }
    } catch (err) {
      failed = !controller.signal.aborted
      if (failed) {
        console.error('[protocol] run failed', err)
        // Lesson 27: say why, so the window can show it instead of going quiet.
        message = err instanceof Error ? err.message : String(err)
      }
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
              data: failed ? { event: 'failed', error: message } : { event: 'interrupted' }
            }
          }
        } satisfies ProtocolEnvelope)
      }
    }
  })()
}

export function registerProtocolHandlers(): void {
  // Lesson 33: Local or Hosted, and the deployment's URL. The key itself is on the Keys screen.
  ipcMain.handle(IPC.transportGet, () => {
    const { transport, hostedUrl } = loadSettings()
    return { transport, hostedUrl, hasKey: Boolean(process.env.LANGSMITH_API_KEY) }
  })
  ipcMain.handle(
    IPC.transportSet,
    (_event, transport: 'local' | 'hosted', hostedUrl: string | null) => {
      const url = hostedUrl?.trim() || null
      if (url && !/^https:\/\//.test(url))
        throw new Error('The deployment URL must start with https://')
      const saved = saveSettings({ transport, hostedUrl: url })
      forgetHostedGraph()
      return {
        transport: saved.transport,
        hostedUrl: saved.hostedUrl,
        hasKey: Boolean(process.env.LANGSMITH_API_KEY)
      }
    }
  )

  // Commands from the window: the same shape the Agent Server receives over HTTP.
  ipcMain.handle(IPC.protocolCommand, (event, threadId: string, runId: string, command) => {
    if (command.method === 'run.start') {
      startRun(event.sender, threadId, runId, command.params.input)
      return { type: 'success', id: command.id, result: { run_id: runId } }
    }
    // Lesson 25: the user answered an interrupt. Resume the same thread with a Command,
    // keyed by the interrupt's ID, so the paused tool call continues where it stopped.
    if (command.method === 'input.respond') {
      const { interrupt_id, response } = command.params as {
        interrupt_id: string
        response: unknown
      }
      const resume = hostedGraph()
        ? new HostedResume(interrupt_id, response)
        : new Command({ resume: { [interrupt_id]: response } })
      startRun(event.sender, threadId, runId, resume)
      return { type: 'success', id: command.id, result: {} }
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
    const agent = runner()
    const state: StateSnapshot = await agent.getState({ configurable: { thread_id: threadId } })
    if (!state.config.configurable?.checkpoint_id) return null
    // While a run is going, report it as active, so the window rejoins it.
    const next = active.has(threadId) && state.next.length === 0 ? ['model_request'] : state.next
    return toWire({
      values: state.values,
      next,
      // Lesson 25: open interrupts, so a reloaded window still shows the approval card.
      tasks: state.tasks.map((task) => ({
        id: task.id,
        name: task.name,
        // A hosted agent's state calls the ID interrupt_id; the local one calls it id.
        interrupts: (task.interrupts ?? []).map((i: { id?: string; interrupt_id?: string }) => ({
          id: i.id ?? i.interrupt_id,
          value: (i as { value?: unknown }).value
        }))
      })),
      checkpoint: { checkpoint_id: state.config.configurable.checkpoint_id }
    })
  })

  ipcMain.on(IPC.protocolCancel, (_event, threadId: string) => running.get(threadId)?.abort())

  // Rejoin: the running run's events so far, or null when the thread is idle.
  ipcMain.handle(IPC.protocolAttach, (_event, threadId: string) => active.get(threadId) ?? null)
}
