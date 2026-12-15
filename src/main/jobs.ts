import { BrowserWindow, ipcMain, Notification } from 'electron'
import { IPC } from '../shared/ipc'
import { cancelJob } from './graph-server'

// Lesson 24: the Jobs panel's two needs from the main process: cancel a background run,
// and say when one finishes while the user looks elsewhere.
export function registerJobHandlers(): void {
  ipcMain.handle(IPC.jobsCancel, (_event, threadId: string, runId: string) =>
    cancelJob(threadId, runId)
  )

  ipcMain.on(IPC.jobsNotify, (event, title: string, body: string, threadId: string) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    // Only when the window is in the background: the panel already shows it otherwise.
    if (!win || win.isFocused() || !Notification.isSupported()) return
    const note = new Notification({ title, body })
    // A click brings the window back and opens the thread that started the job.
    note.on('click', () => {
      if (win.isMinimized()) win.restore()
      win.show()
      win.focus()
      win.webContents.send(IPC.jobsOpenThread, threadId)
    })
    note.show()
  })
}
