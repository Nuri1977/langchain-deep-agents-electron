import { ipcMain } from 'electron'
import { IPC, type TracingStatus } from '../shared/ipc'
import { loadSettings, saveSettings } from './settings'

// Lesson 29: LangSmith tracing, opt in. Traces hold the user's messages and files, so they
// never leave the computer until the user turns this on. LangChain reads these variables
// on every run, so the switch takes effect from the next message, without a restart.
// Main process only: the window never sees the LangSmith key.
function apply(enabled: boolean): TracingStatus {
  const hasKey = Boolean(process.env.LANGSMITH_API_KEY)
  const on = enabled && hasKey
  process.env.LANGSMITH_TRACING = on ? 'true' : 'false'
  process.env.LANGSMITH_PROJECT ??= 'forge-agent'
  return { enabled: on, hasKey }
}

export function applyTracing(): void {
  apply(loadSettings().tracing)
}

export function registerTracingHandlers(): void {
  ipcMain.handle(IPC.tracingGet, () => apply(loadSettings().tracing))
  ipcMain.handle(IPC.tracingSet, (_event, enabled: boolean) =>
    apply(saveSettings({ tracing: enabled }).tracing)
  )
}
