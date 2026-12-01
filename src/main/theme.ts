import { BrowserWindow, ipcMain, nativeTheme } from 'electron'
import { IPC, type ThemeSetting, type ThemeState } from '../shared/ipc'
import { loadSettings, saveSettings } from './settings'

const MOCHA_BASE = '#1e1e2e'
const LATTE_BASE = '#eff1f5'

function themeState(): ThemeState {
  const setting = loadSettings().theme
  const dark = setting === 'system' ? nativeTheme.shouldUseDarkColors : setting === 'mocha'
  return { setting, resolved: dark ? 'mocha' : 'latte' }
}

export function backgroundColor(): string {
  return themeState().resolved === 'mocha' ? MOCHA_BASE : LATTE_BASE
}

function broadcast(): void {
  const state = themeState()
  for (const win of BrowserWindow.getAllWindows()) {
    win.setBackgroundColor(backgroundColor())
    win.webContents.send(IPC.themeChanged, state)
  }
}

export function registerThemeHandlers(): void {
  ipcMain.handle(IPC.getTheme, () => themeState())
  ipcMain.handle(IPC.setTheme, (_event, setting: ThemeSetting) => {
    saveSettings({ theme: setting })
    broadcast()
    return themeState()
  })
  // Follow the operating system when the user picked "system".
  nativeTheme.on('updated', broadcast)
}
