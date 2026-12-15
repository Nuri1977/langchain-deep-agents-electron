import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { join } from 'node:path'
import { electronApp, is, optimizer } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { IPC, type PingResult } from '../shared/ipc'
import { backgroundColor, registerThemeHandlers } from './theme'
import { loadEnv } from './env'
import { clearAgents, registerAgentHandlers } from './agent/ipc'
import { closeMcp, connectMcp } from './agent/mcp'
import { registerStreamHandlers } from './agent/stream'
import { registerProtocolHandlers } from './agent/protocol'
import { registerThreadHandlers } from './threads'
import { registerWorkspaceHandlers } from './workspace'
import { registerAttachmentHandlers } from './attachments'
import { registerSandboxHandlers, startSandbox, stopSandbox } from './sandbox'
import { registerBrowserHandlers } from './browser'
import { registerSkillsHandlers } from './skills'
import { registerMemoryHandlers } from './memories'
import { registerRetrievalHandlers } from './retrieval'
import { registerContextHandlers } from './context'
import { registerForgeProfiles, registerProfileHandlers } from './agent/profiles'
import { registerProgressHandlers } from './progress'
import { registerJobHandlers } from './jobs'
import { applyTracing, registerTracingHandlers } from './tracing'
import { loadKeys, registerKeyHandlers } from './keys'
import { hardenSessions } from './hardening'
import { startUpdater } from './updater'
import { startGraphServer, stopGraphServer } from './graph-server'

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    show: false,
    title: 'Forge Agent',
    backgroundColor: backgroundColor(),
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  win.on('ready-to-show', () => win.show())

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function registerIpc(): void {
  ipcMain.handle(IPC.ping, (): PingResult => ({
    message: 'pong from the main process',
    versions: {
      node: process.versions.node,
      electron: process.versions.electron,
      chrome: process.versions.chrome
    }
  }))
  registerThemeHandlers()
  registerAgentHandlers()
  registerStreamHandlers()
  registerProtocolHandlers()
  registerThreadHandlers()
  registerWorkspaceHandlers()
  registerAttachmentHandlers()
  registerSandboxHandlers()
  registerBrowserHandlers()
  registerSkillsHandlers()
  registerMemoryHandlers()
  registerRetrievalHandlers()
  registerContextHandlers()
  registerProfileHandlers()
  registerProgressHandlers()
  registerJobHandlers()
  registerTracingHandlers()
  registerKeyHandlers(clearAgents)
}

app.whenReady().then(() => {
  loadEnv()
  // Lesson 30: keys saved on the Keys screen, decrypted into the main process only.
  loadKeys()
  hardenSessions()
  // Lesson 29: tracing stays off unless the user turned it on.
  applyTracing()
  // Lesson 31: the same ID as appId in electron-builder.yml, so Windows groups
  // notifications and the taskbar icon under the installed app.
  electronApp.setAppUserModelId('dev.forge.agent')
  app.on('browser-window-created', (_, win) => optimizer.watchWindowShortcuts(win))

  // Lesson 19: profiles first, so every agent created afterwards uses them.
  registerForgeProfiles()
  registerIpc()
  createWindow()
  // Lesson 31: look for a newer release (packaged builds only).
  startUpdater()
  // Connect MCP servers in the background; agents pick the tools up when ready.
  void connectMcp().then(clearAgents)
  // Lesson 12: start the sandbox if it was on when the app closed.
  void startSandbox()
  // Lesson 24: the local Agent Server for background jobs. Agents made after it's up
  // get the background researcher.
  void startGraphServer().then(clearAgents)

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Close MCP connections before quitting, so stdio child processes don't outlive the app.
let closing = false
app.on('before-quit', (event) => {
  if (closing) return
  closing = true
  event.preventDefault()
  stopGraphServer()
  void Promise.all([closeMcp(), stopSandbox()]).finally(() => app.quit())
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
