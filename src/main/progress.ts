import { app, BrowserWindow, ipcMain } from 'electron'
import { IPC } from '../shared/ipc'

// Lesson 20: show the plan's progress outside the window too: a bar on the taskbar or
// dock icon, and a badge with the number of open items. -1 clears both.
export function registerProgressHandlers(): void {
  ipcMain.on(IPC.progressSet, (event, done: number, total: number) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const active = total > 0 && done < total
    win?.setProgressBar(active ? done / total : -1)
    app.setBadgeCount(active ? total - done : 0)
  })
}
