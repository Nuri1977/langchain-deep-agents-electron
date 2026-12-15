import { app, BrowserWindow, ipcMain } from 'electron'
import electronUpdater from 'electron-updater'
import { IPC, type UpdateState } from '../shared/ipc'

// Lesson 31: updates from GitHub Releases. electron-builder publishes a release with a
// latest.yml (latest-mac.yml, latest-linux.yml) next to the installers; the app reads it,
// downloads a newer version in the background, and installs it on the next restart.
const { autoUpdater } = electronUpdater

function send(state: UpdateState): void {
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send(IPC.updateState, state)
}

export function startUpdater(): void {
  ipcMain.on(IPC.updateInstall, () => autoUpdater.quitAndInstall())
  // In development there's nothing to update, and no release metadata to read.
  if (!app.isPackaged) return
  autoUpdater.autoDownload = true
  autoUpdater.on('update-available', (info) =>
    send({ state: 'downloading', version: info.version })
  )
  autoUpdater.on('update-downloaded', (info) => send({ state: 'ready', version: info.version }))
  autoUpdater.on('error', (err) => console.error('[updater]', err.message))
  void autoUpdater.checkForUpdates()
  // Check again every six hours for people who never close the app.
  setInterval(() => void autoUpdater.checkForUpdates(), 6 * 60 * 60 * 1000)
}
