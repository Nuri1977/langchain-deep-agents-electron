// A tiny MCP server that Forge Agent starts over stdio.
// It runs as its own process, so it can only answer what it's asked.
import os from 'node:os'
import { McpServer } from '@modelcontextprotocol/server'
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio'
import { z } from 'zod'

const server = new McpServer({ name: 'forge-local', version: '1.0.0' })

server.registerTool(
  'get_time',
  {
    description: 'The current date and time in an IANA time zone.',
    inputSchema: z.object({
      timezone: z.string().describe('IANA time zone, for example "Asia/Tokyo"')
    })
  },
  async ({ timezone }) => {
    try {
      const now = new Intl.DateTimeFormat('en-GB', {
        dateStyle: 'full',
        timeStyle: 'long',
        timeZone: timezone
      }).format(new Date())
      return { content: [{ type: 'text', text: `${timezone}: ${now}` }] }
    } catch {
      return { content: [{ type: 'text', text: `Unknown time zone: ${timezone}` }], isError: true }
    }
  }
)

server.registerTool(
  'system_info',
  { description: "Facts about the user's computer: platform, CPUs, memory and uptime." },
  async () => {
    const GB = 1024 ** 3
    const text = [
      `platform: ${os.platform()} ${os.arch()}`,
      `cpus: ${os.cpus().length} × ${os.cpus()[0]?.model ?? 'unknown'}`,
      `memory: ${(os.freemem() / GB).toFixed(1)} GB free of ${(os.totalmem() / GB).toFixed(1)} GB`,
      `uptime: ${(os.uptime() / 3600).toFixed(1)} hours`
    ].join('\n')
    return { content: [{ type: 'text', text }] }
  }
)

await server.connect(new StdioServerTransport())
