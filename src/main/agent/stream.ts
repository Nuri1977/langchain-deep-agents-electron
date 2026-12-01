import { ipcMain } from 'electron'
import type { AIMessage, BaseMessage, ToolMessage } from '@langchain/core/messages'
import { IPC, type AgentEvent, type AgentStreamRequest } from '../../shared/ipc'
import { loadSettings } from '../settings'
import { agentFor } from './ipc'
import { textOf } from './messages'

const runs = new Map<string, AbortController>()

export function registerStreamHandlers(): void {
  ipcMain.on(IPC.agentStream, async (event, { runId, message }: AgentStreamRequest) => {
    const send = (e: AgentEvent): void => {
      if (!event.sender.isDestroyed()) event.sender.send(IPC.agentEvent, e)
    }
    const controller = new AbortController()
    runs.set(runId, controller)
    const choice = loadSettings().model
    const started = Date.now()

    try {
      const stream = await agentFor(choice, false).stream(
        { messages: [{ role: 'user', content: message }] },
        { streamMode: ['messages', 'updates'], signal: controller.signal }
      )

      for await (const [mode, chunk] of stream as AsyncIterable<[string, unknown]>) {
        if (mode === 'messages') {
          // Token by token, from the model node only.
          const [msg, meta] = chunk as [BaseMessage, { langgraph_node: string }]
          const text = meta.langgraph_node === 'model_request' ? textOf(msg) : ''
          if (text) send({ runId, type: 'token', text })
          continue
        }
        // Whole steps: the model asked for tools, or a tool finished.
        for (const [node, update] of Object.entries(
          chunk as Record<string, { messages?: BaseMessage[] }>
        )) {
          for (const m of update?.messages ?? []) {
            if (node === 'model_request') {
              for (const call of (m as AIMessage).tool_calls ?? []) {
                send({
                  runId,
                  type: 'tool-start',
                  id: call.id ?? call.name,
                  name: call.name,
                  args: call.args
                })
              }
            }
            if (node === 'tools') {
              const tm = m as ToolMessage
              send({
                runId,
                type: 'tool-end',
                id: tm.tool_call_id,
                name: tm.name ?? 'tool',
                output: textOf(tm)
              })
            }
          }
        }
      }
      send({ runId, type: 'done', model: choice.model, seconds: (Date.now() - started) / 1000 })
    } catch (err) {
      if (controller.signal.aborted) send({ runId, type: 'cancelled' })
      else send({ runId, type: 'error', message: err instanceof Error ? err.message : String(err) })
    } finally {
      runs.delete(runId)
    }
  })

  ipcMain.on(IPC.agentCancel, (_event, runId: string) => runs.get(runId)?.abort())
}
