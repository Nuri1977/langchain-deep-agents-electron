import { app } from 'electron'
import { spawn, type ChildProcess } from 'node:child_process'
import { createWriteStream } from 'node:fs'
import { createServer } from 'node:net'
import { join } from 'node:path'

// Lesson 24: a local Agent Server for background work. Async subagents run there, on their
// own threads, so a long research job keeps going while the user chats about something else.
// It listens on 127.0.0.1 only: nothing outside this computer can reach it.

let server: ChildProcess | null = null
let url: string | null = null

// Proxy and certificate settings, passed on only when the user has them set.
function networkEnv(): Record<string, string> {
  const names = [
    'HTTPS_PROXY',
    'HTTP_PROXY',
    'NO_PROXY',
    'NODE_EXTRA_CA_CERTS',
    'NODE_USE_ENV_PROXY'
  ]
  return Object.fromEntries(
    names.flatMap((n) => (process.env[n] ? [[n, process.env[n] as string]] : []))
  )
}

// Ask the OS for a free port, then give it back for the server to take.
function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer()
    probe.once('error', reject)
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address()
      const port = typeof address === 'object' && address ? address.port : 0
      probe.close(() => resolve(port))
    })
  })
}

async function waitUntilHealthy(base: string, timeoutMs = 60_000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${base}/ok`)
      if (res.ok) return true
    } catch {
      // not listening yet
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  return false
}

// Starts the server once. Returns its URL, or null when it couldn't start: the app
// then simply has no background researcher, and everything else still works.
export async function startGraphServer(): Promise<string | null> {
  // Lesson 31: an installed app has no source graphs or LangGraph CLI to run, so it
  // has no background researcher. Everything else works the same.
  if (app.isPackaged) return null
  if (url) return url
  const port = await freePort()
  const root = app.getAppPath()
  const cli = join(root, 'node_modules', '.bin', 'langgraphjs')
  const log = createWriteStream(join(app.getPath('userData'), 'graph-server.log'), { flags: 'a' })

  server = spawn(
    cli,
    ['dev', '--host', '127.0.0.1', '--port', String(port), '--no-browser', '--no-reload'],
    {
      cwd: root,
      // Keys travel in the environment only: never on the command line, never in a file.
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        GOOGLE_API_KEY: process.env.GOOGLE_API_KEY,
        NVIDIA_API_KEY: process.env.NVIDIA_API_KEY,
        // Company networks often need a proxy or their own certificate. Without these,
        // the server's model calls fail with "fetch failed".
        ...networkEnv()
      },
      stdio: ['ignore', 'pipe', 'pipe']
    }
  )
  server.stdout?.pipe(log)
  server.stderr?.pipe(log)
  server.once('exit', () => {
    server = null
    url = null
  })

  const base = `http://127.0.0.1:${port}`
  if (!(await waitUntilHealthy(base))) {
    stopGraphServer()
    return null
  }
  url = base
  return url
}

export function graphServerUrl(): string | null {
  return url
}

// Asks the server to stop a background run, for the Jobs panel's Cancel button.
export async function cancelJob(threadId: string, runId: string): Promise<void> {
  if (!url) return
  await fetch(`${url}/threads/${threadId}/runs/${runId}/cancel`, { method: 'POST' })
}

export function stopGraphServer(): void {
  server?.kill()
  server = null
  url = null
}
