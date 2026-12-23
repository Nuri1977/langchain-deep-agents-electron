import { app, ipcMain, safeStorage } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { IPC, type KeyName, type KeyStatus } from '../shared/ipc'

// Lesson 30: the user's API keys, encrypted with the operating system's keychain
// (Keychain on macOS, DPAPI on Windows, the secret service on Linux).
// The window can set a key, clear it and ask whether it's set. It can never read one back.

export const KEY_NAMES: KeyName[] = [
  'GOOGLE_API_KEY',
  'NVIDIA_API_KEY',
  'LANGSMITH_API_KEY',
  'TAVILY_API_KEY'
]
const vaultFile = (): string => join(app.getPath('userData'), 'keys.json')

function readVault(): Partial<Record<KeyName, string>> {
  try {
    return JSON.parse(readFileSync(vaultFile(), 'utf8'))
  } catch {
    return {}
  }
}

// Linux without a keyring falls back to 'basic_text', a password built into Chromium.
// That only scrambles the key, so it doesn't count as protection here.
function canProtect(): boolean {
  if (!safeStorage.isEncryptionAvailable()) return false
  return process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text'
}

// At startup: decrypt each saved key into this process's environment, where the
// models read it. A key already in the environment (development) wins.
export function loadKeys(): void {
  if (!canProtect()) return
  for (const [name, sealed] of Object.entries(readVault())) {
    if (process.env[name] || !sealed) continue
    process.env[name] = safeStorage.decryptString(Buffer.from(sealed, 'base64'))
  }
}

function status(): KeyStatus[] {
  const vault = readVault()
  return KEY_NAMES.map((name) => ({ name, set: Boolean(process.env[name] || vault[name]) }))
}

// A cheap request that proves the key works, without spending tokens.
async function testKey(name: KeyName): Promise<{ ok: boolean; message: string }> {
  const key = process.env[name]
  if (!key) return { ok: false, message: 'Not set' }
  try {
    let res: Response
    if (name === 'GOOGLE_API_KEY') {
      res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', {
        headers: { 'x-goog-api-key': key }
      })
    } else if (name === 'NVIDIA_API_KEY') {
      res = await fetch('https://integrate.api.nvidia.com/v1/models', {
        headers: { authorization: `Bearer ${key}` }
      })
    } else if (name === 'TAVILY_API_KEY') {
      res = await fetch('https://api.tavily.com/usage', {
        headers: { authorization: `Bearer ${key}` }
      })
    } else {
      res = await fetch('https://api.smith.langchain.com/api/v1/sessions?limit=1', {
        headers: { 'x-api-key': key }
      })
    }
    return res.ok
      ? { ok: true, message: 'Works' }
      : {
          ok: false,
          message: res.status === 401 || res.status === 403 ? 'Rejected' : `HTTP ${res.status}`
        }
  } catch {
    return { ok: false, message: 'No connection' }
  }
}

export function registerKeyHandlers(onChange: () => void): void {
  ipcMain.handle(IPC.keysStatus, () => status())
  ipcMain.handle(IPC.keysSet, (_event, name: KeyName, value: string) => {
    if (!KEY_NAMES.includes(name)) throw new Error('Unknown key')
    if (!canProtect()) throw new Error('This system has no keychain to protect the key.')
    const vault = readVault()
    vault[name] = safeStorage.encryptString(value.trim()).toString('base64')
    writeFileSync(vaultFile(), JSON.stringify(vault), { mode: 0o600 })
    process.env[name] = value.trim()
    onChange() // models are built with the key: build agents again
    return status()
  })
  ipcMain.handle(IPC.keysClear, (_event, name: KeyName) => {
    const vault = readVault()
    delete vault[name]
    writeFileSync(vaultFile(), JSON.stringify(vault), { mode: 0o600 })
    delete process.env[name]
    onChange()
    return status()
  })
  ipcMain.handle(IPC.keysTest, (_event, name: KeyName) => testKey(name))
}
