import { execFile, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import {
  BaseSandbox,
  type ExecuteResponse,
  type FileDownloadResponse,
  type FileUploadResponse
} from 'deepagents'
import type { SandboxCommand } from '../../shared/ipc'

// The image every sandbox starts from: Python on a small Debian.
export const SANDBOX_IMAGE = 'mirror.gcr.io/library/python:3.12-slim'
const MAX_OUTPUT = 50_000 // characters of output the model gets back
const TIMEOUT_MS = 60_000 // a command that runs longer is stopped

// Run docker with arguments, never through a shell on the user's machine.
function docker(args: string[], input?: Uint8Array): Promise<{ out: string; code: number }> {
  return new Promise((resolve) => {
    const child = spawn('docker', args)
    let out = ''
    child.stdout.on('data', (d) => (out += d))
    child.stderr.on('data', (d) => (out += d))
    const timer = setTimeout(() => child.kill('SIGKILL'), TIMEOUT_MS)
    child.on('close', (code) => {
      clearTimeout(timer)
      resolve({ out, code: code ?? -1 })
    })
    child.on('error', (err) => resolve({ out: err.message, code: -1 }))
    if (input) child.stdin.end(input)
    else child.stdin.end()
  })
}

// A deep agents sandbox backed by a local Docker container.
// BaseSandbox builds ls, read, write, edit, glob and grep on top of execute.
export class DockerSandbox extends BaseSandbox {
  readonly id = `forge-${randomUUID().slice(0, 8)}`
  history: SandboxCommand[] = []
  onCommand: () => void = () => {}

  // No network, limited memory and CPU, removed as soon as it stops.
  async start(): Promise<void> {
    const { out, code } = await docker([
      'run',
      '-d',
      '--rm',
      '--name',
      this.id,
      '--network',
      'none',
      '--memory',
      '512m',
      '--cpus',
      '1',
      '-w',
      '/work',
      SANDBOX_IMAGE,
      'sleep',
      'infinity'
    ])
    if (code !== 0) throw new Error(`Could not start the sandbox: ${out.trim()}`)
  }

  async stop(): Promise<void> {
    await docker(['rm', '-f', this.id])
  }

  async execute(command: string): Promise<ExecuteResponse> {
    const { out, code } = await docker(['exec', this.id, 'sh', '-c', command])
    const truncated = out.length > MAX_OUTPUT
    const output = truncated ? out.slice(0, MAX_OUTPUT) : out
    this.history = [...this.history, { command, output, exitCode: code }].slice(-20)
    this.onCommand()
    return { output, exitCode: code, truncated }
  }

  // Files go in through stdin, so their content never touches a shell command line.
  async uploadFiles(files: Array<[string, Uint8Array]>): Promise<FileUploadResponse[]> {
    const results: FileUploadResponse[] = []
    for (const [path, content] of files) {
      const script = 'mkdir -p "$(dirname "$1")" && cat > "$1"'
      const { code } = await docker(
        ['exec', '-i', this.id, 'sh', '-c', script, 'sh', path],
        content
      )
      results.push({ path, error: code === 0 ? null : 'permission_denied' })
    }
    return results
  }

  async downloadFiles(paths: string[]): Promise<FileDownloadResponse[]> {
    const results: FileDownloadResponse[] = []
    for (const path of paths) {
      const content = await new Promise<Buffer | null>((resolve) =>
        execFile(
          'docker',
          ['exec', this.id, 'cat', '--', path],
          { encoding: 'buffer' },
          (err, out) => resolve(err ? null : out)
        )
      )
      results.push({ path, content, error: content ? null : 'file_not_found' })
    }
    return results
  }
}

// Is Docker installed and running on this computer?
export async function dockerAvailable(): Promise<boolean> {
  return (await docker(['info', '--format', '{{.ServerVersion}}'])).code === 0
}
