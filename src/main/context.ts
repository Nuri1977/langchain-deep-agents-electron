import { ipcMain } from 'electron'
import { IPC } from '../shared/ipc'
import { clearAgents } from './agent/ipc'
import { loadSettings, saveSettings } from './settings'

// Lesson 18: when to compact the conversation. A change rebuilds the agents.
export function registerContextHandlers(): void {
  ipcMain.handle(IPC.compactGet, () => loadSettings().compactAt)
  ipcMain.handle(IPC.compactSet, (_event, tokens: number) => {
    saveSettings({ compactAt: tokens })
    clearAgents()
    return tokens
  })
}
