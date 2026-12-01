import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import {
  IPC,
  type AgentEvent,
  type AgentStreamRequest,
  type AgentInvokeOptions,
  type AgentInvokeResult,
  type ModelChoice,
  type PingResult,
  type ThemeSetting,
  type ThemeState
} from '../shared/ipc'

// The only door between the window and the main process.
const forge = {
  ping: (): Promise<PingResult> => ipcRenderer.invoke(IPC.ping),
  agent: {
    invoke: (message: string, options: AgentInvokeOptions): Promise<AgentInvokeResult> =>
      ipcRenderer.invoke(IPC.agentInvoke, message, options),
    stream: (request: AgentStreamRequest): void => ipcRenderer.send(IPC.agentStream, request),
    cancel: (runId: string): void => ipcRenderer.send(IPC.agentCancel, runId),
    onEvent: (listener: (event: AgentEvent) => void): (() => void) => {
      const handler = (_event: IpcRendererEvent, e: AgentEvent): void => listener(e)
      ipcRenderer.on(IPC.agentEvent, handler)
      return () => ipcRenderer.removeListener(IPC.agentEvent, handler)
    }
  },
  model: {
    get: (): Promise<ModelChoice> => ipcRenderer.invoke(IPC.getModel),
    set: (choice: ModelChoice): Promise<ModelChoice> => ipcRenderer.invoke(IPC.setModel, choice)
  },
  theme: {
    get: (): Promise<ThemeState> => ipcRenderer.invoke(IPC.getTheme),
    set: (setting: ThemeSetting): Promise<ThemeState> => ipcRenderer.invoke(IPC.setTheme, setting),
    onChange: (listener: (state: ThemeState) => void): (() => void) => {
      const handler = (_event: IpcRendererEvent, state: ThemeState): void => listener(state)
      ipcRenderer.on(IPC.themeChanged, handler)
      return () => ipcRenderer.removeListener(IPC.themeChanged, handler)
    }
  }
}

export type ForgeApi = typeof forge

contextBridge.exposeInMainWorld('forge', forge)
