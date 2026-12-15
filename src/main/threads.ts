import Database from 'better-sqlite3'
import type { StateSnapshot } from '@langchain/langgraph'
import { BrowserWindow, ipcMain } from 'electron'
import { IPC, type ThreadInfo } from '../shared/ipc'
import { checkpointer, DB_PATH } from './agent/memory'
import { agentFor } from './agent/ipc'
import { loadSettings } from './settings'

// The checkpointer stores state, not titles. A small table of our own
// in the same database keeps the sidebar list.
const db = new Database(DB_PATH)
db.pragma('journal_mode = WAL')
db.exec(`CREATE TABLE IF NOT EXISTS threads (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  updated_at INTEGER NOT NULL
)`)

function changed(): void {
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send(IPC.threadsChanged)
}

export function listThreads(): ThreadInfo[] {
  return db
    .prepare('SELECT id, title, updated_at AS updatedAt FROM threads ORDER BY updated_at DESC')
    .all() as ThreadInfo[]
}

// Called on every run: a new thread gets its first message as title.
export function touchThread(id: string, firstMessage: string): void {
  const title = firstMessage.trim().slice(0, 48) || 'New chat'
  db.prepare(
    `INSERT INTO threads (id, title, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET updated_at = excluded.updated_at`
  ).run(id, title, Date.now())
  changed()
}

// Lesson 30: threads that stopped mid-run to wait for an approval. The checkpoint
// remembers where each one paused, even after a restart, so the sidebar can show them.
async function pausedThreads(): Promise<string[]> {
  const agent = agentFor(loadSettings().model, false)
  const paused: string[] = []
  for (const { id } of listThreads().slice(0, 50)) {
    const state: StateSnapshot = await agent.getState({ configurable: { thread_id: id } })
    if (state.tasks.some((task) => (task.interrupts ?? []).length > 0)) paused.push(id)
  }
  return paused
}

export function registerThreadHandlers(): void {
  ipcMain.handle(IPC.threadsPaused, () => pausedThreads())
  ipcMain.handle(IPC.threadsList, () => listThreads())
  ipcMain.handle(IPC.threadsRename, (_e, id: string, title: string) => {
    db.prepare('UPDATE threads SET title = ? WHERE id = ?').run(title.trim() || 'Untitled', id)
    changed()
  })
  ipcMain.handle(IPC.threadsDelete, async (_e, id: string) => {
    await checkpointer.deleteThread(id) // every checkpoint of the thread
    db.prepare('DELETE FROM threads WHERE id = ?').run(id)
    changed()
  })
}
