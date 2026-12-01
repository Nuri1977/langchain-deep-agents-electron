import { ipcMain } from 'electron'
import type { AIMessage, BaseMessage } from '@langchain/core/messages'
import { IPC, type AgentInvokeResult } from '../../shared/ipc'
import { createAgent } from './agent'

let agent: ReturnType<typeof createAgent> | null = null

function textOf(message: BaseMessage | undefined): string {
  if (!message) return ''
  return typeof message.content === 'string'
    ? message.content
    : message.content.map((part) => ('text' in part ? part.text : '')).join('')
}

export function registerAgentHandlers(): void {
  ipcMain.handle(IPC.agentInvoke, async (_event, message: string): Promise<AgentInvokeResult> => {
    agent ??= createAgent()
    const result = await agent.invoke({ messages: [{ role: 'user', content: message }] })

    const toolCalls = result.messages.flatMap((m) =>
      ((m as AIMessage).tool_calls ?? []).map((call) => ({ name: call.name, args: call.args }))
    )
    return {
      reply: textOf(result.messages.at(-1)),
      toolCalls,
      files: Object.keys(result.files ?? {})
    }
  })
}
