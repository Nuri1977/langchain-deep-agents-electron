import { BrowserWindow, ipcMain } from 'electron'
import { IPC, type SandboxStatus } from '../shared/ipc'
import { clearAgents } from './agent/ipc'
import { DockerSandbox, SANDBOX_IMAGE, dockerAvailable } from './agent/sandbox'
import { loadSettings, saveSettings } from './settings'

// One sandbox for the whole app, shared by every thread.
let sandbox: DockerSandbox | null = null
let error: string | null = null

export function currentSandbox(): DockerSandbox | null {
  return sandbox
}

function notify(): void {
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send(IPC.sandboxChanged)
}

// Start a fresh container, or stop the running one. Agents are rebuilt either way.
async function apply(enabled: boolean): Promise<void> {
  error = null
  if (sandbox) {
    await sandbox.stop()
    sandbox = null
  }
  if (enabled) {
    if (!(await dockerAvailable())) error = 'Docker is not running on this computer.'
    else {
      const next = new DockerSandbox()
      try {
        await next.start()
        next.onCommand = notify
        sandbox = next
      } catch (err) {
        error = err instanceof Error ? err.message : String(err)
      }
    }
  }
  clearAgents()
  notify()
}

async function status(): Promise<SandboxStatus> {
  return {
    enabled: loadSettings().sandbox,
    dockerReady: await dockerAvailable(),
    id: sandbox?.id ?? null,
    image: SANDBOX_IMAGE,
    history: sandbox?.history ?? [],
    error
  }
}

// At launch: start the sandbox if the user left it on.
export async function startSandbox(): Promise<void> {
  if (loadSettings().sandbox) await apply(true)
}

// At quit: never leave a container running.
export async function stopSandbox(): Promise<void> {
  await sandbox?.stop()
  sandbox = null
}

export function registerSandboxHandlers(): void {
  // Lesson 14: the interpreter switch lives on the same screen. A change rebuilds the agents.
  ipcMain.handle(IPC.interpreterGet, () => loadSettings().interpreter)
  ipcMain.handle(IPC.interpreterSet, (_event, enabled: boolean) => {
    saveSettings({ interpreter: enabled })
    clearAgents()
    return enabled
  })
  ipcMain.handle(IPC.sandboxStatus, () => status())
  ipcMain.handle(IPC.sandboxSet, async (_event, enabled: boolean) => {
    saveSettings({ sandbox: enabled })
    await apply(enabled)
    return status()
  })
}
