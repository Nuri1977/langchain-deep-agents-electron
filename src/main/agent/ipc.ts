import { ipcMain } from 'electron'
import type { AIMessage } from '@langchain/core/messages'
import {
  IPC,
  type AgentInvokeOptions,
  type AgentInvokeResult,
  type ModelChoice
} from '../../shared/ipc'
import { loadSettings, saveSettings } from '../settings'
import { createAgent, middlewareNames, type ForgeAgent } from './agent'
import { readAudit } from './middleware/audit'
import { connectMcp, mcpStatus } from './mcp'
import { textOf } from './messages'

// One agent per model and mode, created the first time it is used.
const agents = new Map<string, ForgeAgent>()

// MCP tools changed: build every agent again on next use.
export function clearAgents(): void {
  agents.clear()
}

export function agentFor(choice: ModelChoice, brief: boolean): ForgeAgent {
  const key = `${choice.provider}:${choice.model}:${brief ? 'brief' : 'chat'}`
  if (!agents.has(key)) agents.set(key, createAgent(choice, brief))
  return agents.get(key)!
}

export function registerAgentHandlers(): void {
  ipcMain.handle(IPC.getModel, () => loadSettings().model)

  // Lesson 26: the Middleware screen. Build the agent once so the list is current.
  ipcMain.handle(IPC.middlewareList, () => {
    agentFor(loadSettings().model, false)
    return middlewareNames()
  })
  ipcMain.handle(IPC.auditRead, () => readAudit(50))
  ipcMain.handle(IPC.setModel, (_event, model: ModelChoice) => saveSettings({ model }).model)

  // Lesson 08: the MCP screen.
  ipcMain.handle(IPC.mcpStatus, () => mcpStatus())
  ipcMain.handle(IPC.mcpSetEnabled, async (_event, name: string, enabled: boolean) => {
    const current = loadSettings().mcpEnabled.filter((n) => n !== name)
    saveSettings({ mcpEnabled: enabled ? [...current, name] : current })
    await connectMcp()
    clearAgents()
    return mcpStatus()
  })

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
