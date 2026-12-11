import { BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { watch, type FSWatcher } from 'node:fs'
import { readdir, readFile, stat } from 'node:fs/promises'
import { extname, join, relative, resolve, sep } from 'node:path'
import type { StateSnapshot } from '@langchain/langgraph'
import { IPC, type FileEntry, type FileListing, type PermissionSettings } from '../shared/ipc'
import { agentFor, clearAgents } from './agent/ipc'
import { loadSettings, saveSettings } from './settings'
import { isValidPattern } from './agent/permissions'

const PREFIX = '/workspace/'
const SKIP = new Set(['node_modules', '.git'])
const MAX_FILES = 500
const IMAGE_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp'
}

// Every file under the workspace, as the agent sees it: /workspace/...
async function listDisk(root: string): Promise<FileEntry[]> {
  const files: FileEntry[] = []
  async function walk(dir: string): Promise<void> {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (files.length >= MAX_FILES || SKIP.has(entry.name) || entry.name.startsWith('.')) continue
      const full = join(dir, entry.name)
      if (entry.isDirectory()) await walk(full)
      else if (entry.isFile()) {
        const path = PREFIX + relative(root, full).split(sep).join('/')
        files.push({ path, size: (await stat(full)).size })
      }
    }
  }
  await walk(root).catch(() => undefined)
  return files.sort((a, b) => a.path.localeCompare(b.path))
}

// The thread's own files, from the latest checkpoint.
async function scratchFiles(
  threadId: string | null
): Promise<Record<string, { content: unknown }>> {
  if (!threadId) return {}
  const agent = agentFor(loadSettings().model, false)
  const state: StateSnapshot = await agent.getState({ configurable: { thread_id: threadId } })
  return (state.values as { files?: Record<string, { content: unknown }> }).files ?? {}
}

// File content as text. v2 files hold a string; old v1 files hold an array of lines.
function text(content: unknown): string {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) return content.join('\n')
  return '(binary file)'
}

// A workspace path, resolved on disk, but never outside the folder.
function onDisk(root: string, path: string): string {
  const full = resolve(root, path.slice(PREFIX.length))
  if (full !== root && !full.startsWith(root + sep))
    throw new Error('Path is outside the workspace')
  return full
}

// Tell the window when files change on disk, whoever changed them.
let watcher: FSWatcher | null = null
let timer: NodeJS.Timeout | undefined
function watchWorkspace(): void {
  watcher?.close()
  watcher = null
  const { workspace } = loadSettings()
  if (!workspace) return
  watcher = watch(workspace, { recursive: true }, () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      for (const win of BrowserWindow.getAllWindows()) win.webContents.send(IPC.filesChanged)
    }, 200)
  })
  watcher.on('error', () => watcher?.close())
}

export function registerWorkspaceHandlers(): void {
  watchWorkspace()

  // Pick a folder with the system dialog. A new folder means new agents.
  ipcMain.handle(IPC.workspacePick, async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)!
    const result = await dialog.showOpenDialog(win, {
      title: 'Choose a workspace folder',
      properties: ['openDirectory', 'createDirectory']
    })
    if (result.canceled || !result.filePaths[0]) return loadSettings().workspace
    saveSettings({ workspace: result.filePaths[0] })
    clearAgents()
    watchWorkspace()
    return result.filePaths[0]
  })

  // Open the folder in Finder, Explorer or Files.
  ipcMain.handle(IPC.workspaceOpen, async () => {
    const { workspace } = loadSettings()
    if (workspace) await shell.openPath(workspace)
  })

  // Lesson 10: the permission rules. A bad path is refused here, not when the agent is built.
  ipcMain.handle(IPC.permissionsGet, () => loadSettings().permissions)
  ipcMain.handle(IPC.permissionsSet, (_event, next: PermissionSettings) => {
    const bad = next.protected.find((p) => !isValidPattern(p))
    if (bad) throw new Error(`Not a valid path pattern: ${bad}`)
    saveSettings({ permissions: next })
    clearAgents()
    return next
  })

  // Both sides of the agent's filesystem: real files and scratch files.
  ipcMain.handle(IPC.filesList, async (_event, threadId: string | null): Promise<FileListing> => {
    const { workspace } = loadSettings()
    const scratch = Object.entries(await scratchFiles(threadId)).map(([path, file]) => ({
      path,
      size: text(file.content).length
    }))
    return { workspace, disk: workspace ? await listDisk(workspace) : [], scratch }
  })

  // Read one file: from disk under /workspace/, from the thread's state otherwise.
  ipcMain.handle(IPC.filesRead, async (_event, threadId: string | null, path: string) => {
    const { workspace } = loadSettings()
    if (workspace && path.startsWith(PREFIX)) {
      const full = onDisk(workspace, path)
      // Lesson 11: images come back as a data URL, so the viewer can show them.
      const image = IMAGE_TYPES[extname(full).toLowerCase()]
      if (image) return `data:${image};base64,${(await readFile(full)).toString('base64')}`
      return readFile(full, 'utf8')
    }
    const file = (await scratchFiles(threadId))[path]
    return file ? text(file.content) : ''
  })
}
