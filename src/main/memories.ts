import { app, ipcMain, shell } from 'electron'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { IPC } from '../shared/ipc'

// What a fresh memory file looks like. The agent fills it in with edit_file.
const TEMPLATE = `# Forge memory

## About the user

## Preferences
`

// Long-term memory lives in a folder in the app's user data, so it survives
// restarts and is shared by every thread. The agent sees it as /memories/.
export function memoriesDir(): string {
  const dir = join(app.getPath('userData'), 'memories')
  mkdirSync(dir, { recursive: true })
  const file = join(dir, 'AGENTS.md')
  if (!existsSync(file)) writeFileSync(file, TEMPLATE)
  return dir
}

const memoryFile = (): string => join(memoriesDir(), 'AGENTS.md')

export function registerMemoryHandlers(): void {
  ipcMain.handle(IPC.memoryRead, () => readFileSync(memoryFile(), 'utf8'))
  ipcMain.handle(IPC.memoryWrite, (_event, text: string) => writeFileSync(memoryFile(), text))
  // Forget everything: back to the empty template.
  ipcMain.handle(IPC.memoryReset, () => {
    writeFileSync(memoryFile(), TEMPLATE)
    return TEMPLATE
  })
  ipcMain.handle(IPC.memoryOpen, () => shell.openPath(memoriesDir()))
}
