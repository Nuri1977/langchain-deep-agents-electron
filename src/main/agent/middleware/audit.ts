import { app } from 'electron'
import { appendFile, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createMiddleware } from 'langchain'

// Lesson 26: our own middleware. It wraps every tool call and writes one line to an audit
// log: when, which thread, which tool, how long it took, and whether it worked.
// It never writes the arguments or the result: those can hold the user's private data.

export interface AuditEntry {
  time: string
  thread: string
  tool: string
  ms: number
  ok: boolean
  error?: string
}

export function auditFile(): string {
  return join(app.getPath('userData'), 'audit.jsonl')
}

export function createAuditMiddleware(): ReturnType<typeof createMiddleware> {
  return createMiddleware({
    name: 'AuditMiddleware',
    wrapToolCall: async (request, handler) => {
      const started = Date.now()
      const runtime = request.runtime as { configurable?: { thread_id?: string } }
      const entry = (ok: boolean, error?: string): AuditEntry => ({
        time: new Date(started).toISOString(),
        thread: runtime.configurable?.thread_id ?? 'unknown',
        tool: request.toolCall.name,
        ms: Date.now() - started,
        ok,
        ...(error ? { error: error.slice(0, 200) } : {})
      })
      try {
        const result = await handler(request)
        // A tool that reports a failure in its message still counts as an error.
        const failed = 'status' in result && result.status === 'error'
        await appendFile(auditFile(), JSON.stringify(entry(!failed)) + '\n')
        return result
      } catch (err) {
        await appendFile(auditFile(), JSON.stringify(entry(false, String(err))) + '\n')
        throw err
      }
    }
  })
}

// The newest lines first, for the Middleware screen.
export async function readAudit(limit = 50): Promise<AuditEntry[]> {
  try {
    const lines = (await readFile(auditFile(), 'utf8')).trim().split('\n').filter(Boolean)
    return lines
      .slice(-limit)
      .reverse()
      .map((line) => JSON.parse(line) as AuditEntry)
  } catch {
    return []
  }
}
