import { app } from 'electron'
import { join } from 'node:path'
import { MCPAdapter, type Connection } from '@langchain/mcp-adapters'
import type { StructuredToolInterface } from '@langchain/core/tools'
import type { McpServerStatus } from '../../shared/ipc'
import { loadSettings } from '../settings'

// The MCP servers Forge Agent knows: one remote over HTTP, one local over stdio.
const SERVERS: Record<string, { label: string; connection: () => Connection }> = {
  docs: {
    label: 'LangChain Docs (HTTP)',
    connection: () => ({ url: 'https://docs.langchain.com/mcp' })
  },
  local: {
    label: 'Forge local tools (stdio)',
    // Electron's own binary runs the server as plain Node, as a child process.
    connection: () => ({
      transport: 'stdio',
      command: process.execPath,
      args: [join(app.getAppPath(), 'mcp', 'forge-tools.mjs')],
      env: { ELECTRON_RUN_AS_NODE: '1' }
    })
  }
}

let adapter: MCPAdapter | null = null
let tools: StructuredToolInterface[] = []
let status: McpServerStatus[] = []

export const mcpTools = (): StructuredToolInterface[] => tools
export const mcpStatus = (): McpServerStatus[] => status

// (Re)connect to every enabled server and collect their tools.
export async function connectMcp(): Promise<void> {
  await closeMcp()
  const enabled = loadSettings().mcpEnabled
  const failed = new Set<string>()
  const servers = Object.fromEntries(
    Object.entries(SERVERS)
      .filter(([name]) => enabled.includes(name))
      .map(([name, server]) => [name, server.connection()])
  )
  adapter = new MCPAdapter({
    servers,
    // One broken server shouldn't take the others down.
    onConnectionError: ({ serverName }) => void failed.add(serverName)
  })
  const toolsets = await adapter.listToolsets()
  tools = Object.values(toolsets).flat()
  status = Object.entries(SERVERS).map(([name, server]) => ({
    name,
    label: server.label,
    enabled: enabled.includes(name),
    state: !enabled.includes(name) ? 'off' : failed.has(name) ? 'error' : 'connected',
    tools: (toolsets[name] ?? []).map((t) => t.name)
  }))
}

// Close every connection. For stdio servers, that ends the child process.
export async function closeMcp(): Promise<void> {
  await adapter?.close()
  adapter = null
  tools = []
}
