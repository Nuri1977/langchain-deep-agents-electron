import { ipcMain } from 'electron'
import type { AIMessage, BaseMessage } from '@langchain/core/messages'
import {
  IPC,
  type AgentInvokeOptions,
  type AgentInvokeResult,
  type ModelChoice
} from '../../shared/ipc'
import { loadSettings, saveSettings } from '../settings'
import { createAgent, type ForgeAgent } from './agent'

// One agent per model and mode, created the first time it is used.
const agents = new Map<string, ForgeAgent>()

function agentFor(choice: ModelChoice, brief: boolean): ForgeAgent {
  const key = `${choice.provider}:${choice.model}:${brief ? 'brief' : 'chat'}`
  if (!agents.has(key)) agents.set(key, createAgent(choice, brief))
  return agents.get(key)!
}

function textOf(message: BaseMessage | undefined): string {
  if (!message) return ''
  return typeof message.content === 'string'
    ? message.content
    : message.content.map((part) => ('text' in part ? part.text : '')).join('')
}

export function registerAgentHandlers(): void {
  ipcMain.handle(IPC.getModel, () => loadSettings().model)
  ipcMain.handle(IPC.setModel, (_event, model: ModelChoice) => saveSettings({ model }).model)

  ipcMain.handle(
    IPC.agentInvoke,
    async (_event, message: string, options: AgentInvokeOptions): Promise<AgentInvokeResult> => {
      const choice = loadSettings().model
      const started = Date.now()
      const result = await agentFor(choice, options.brief).invoke({
        messages: [{ role: 'user', content: message }],
        topic: message.slice(0, 80)
      })

      const toolCalls = result.messages.flatMap((m) =>
        ((m as AIMessage).tool_calls ?? []).map((call) => ({ name: call.name, args: call.args }))
      )
      return {
        model: choice.model,
        seconds: (Date.now() - started) / 1000,
        reply: textOf(result.messages.at(-1)),
        toolCalls,
        files: Object.keys(result.files ?? {}),
        brief: result.structuredResponse
      }
    }
  )
}
