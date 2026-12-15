import { contextBridge, ipcRenderer, webUtils, type IpcRendererEvent } from 'electron'
import {
  IPC,
  type AgentEvent,
  type AgentStreamRequest,
  type Attachment,
  type SandboxStatus,
  type BrowserBounds,
  type BrowserInfo,
  type SkillInfo,
  type IndexStatus,
  type ProfileInfo,
  type AuditEntry,
  type TracingStatus,
  type KeyName,
  type KeyStatus,
  type UpdateState,
  type TransportSettings,
  type AgentInvokeOptions,
  type AgentInvokeResult,
  type FileListing,
  type PermissionSettings,
  type McpServerStatus,
  type ModelChoice,
  type ActiveRun,
  type ProtocolEnvelope,
  type ThreadInfo,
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
  // Lesson 07: saved threads for the sidebar.
  threads: {
    list: (): Promise<ThreadInfo[]> => ipcRenderer.invoke(IPC.threadsList),
    rename: (id: string, title: string): Promise<void> =>
      ipcRenderer.invoke(IPC.threadsRename, id, title),
    remove: (id: string): Promise<void> => ipcRenderer.invoke(IPC.threadsDelete, id),
    // Lesson 30: threads whose run is paused, waiting for an approval.
    paused: (): Promise<string[]> => ipcRenderer.invoke(IPC.threadsPaused),
    onChange: (listener: () => void): (() => void) => {
      const handler = (): void => listener()
      ipcRenderer.on(IPC.threadsChanged, handler)
      return () => ipcRenderer.removeListener(IPC.threadsChanged, handler)
    }
  },
  // Lesson 06: the agent streaming protocol over IPC.
  protocol: {
    send: (threadId: string, runId: string, command: unknown): Promise<unknown> =>
      ipcRenderer.invoke(IPC.protocolCommand, threadId, runId, command),
    state: (threadId: string): Promise<unknown> => ipcRenderer.invoke(IPC.protocolState, threadId),
    cancel: (threadId: string): void => ipcRenderer.send(IPC.protocolCancel, threadId),
    attach: (threadId: string): Promise<ActiveRun | null> =>
      ipcRenderer.invoke(IPC.protocolAttach, threadId),
    onEvent: (listener: (envelope: ProtocolEnvelope) => void): (() => void) => {
      const handler = (_event: IpcRendererEvent, e: ProtocolEnvelope): void => listener(e)
      ipcRenderer.on(IPC.protocolEvent, handler)
      return () => ipcRenderer.removeListener(IPC.protocolEvent, handler)
    }
  },
  // Lesson 09: the workspace folder and the agent's files.
  files: {
    list: (threadId: string | null): Promise<FileListing> =>
      ipcRenderer.invoke(IPC.filesList, threadId),
    read: (threadId: string | null, path: string): Promise<string> =>
      ipcRenderer.invoke(IPC.filesRead, threadId, path),
    pickWorkspace: (): Promise<string | null> => ipcRenderer.invoke(IPC.workspacePick),
    openWorkspace: (): Promise<void> => ipcRenderer.invoke(IPC.workspaceOpen),
    onChanged: (listener: () => void): (() => void) => {
      const handler = (): void => listener()
      ipcRenderer.on(IPC.filesChanged, handler)
      return () => ipcRenderer.removeListener(IPC.filesChanged, handler)
    }
  },
  // Lesson 11: dropped files. A File from a drop only knows its path in the preload.
  attachments: {
    pathFor: (file: File): string => webUtils.getPathForFile(file),
    read: (path: string): Promise<Attachment> => ipcRenderer.invoke(IPC.attachmentRead, path)
  },
  // Lesson 13: the agent's browser.
  browser: {
    info: (): Promise<BrowserInfo> => ipcRenderer.invoke(IPC.browserInfo),
    place: (bounds: BrowserBounds | null): void => ipcRenderer.send(IPC.browserBounds, bounds),
    onChanged: (listener: (info: BrowserInfo) => void): (() => void) => {
      const handler = (_event: IpcRendererEvent, info: BrowserInfo): void => listener(info)
      ipcRenderer.on(IPC.browserChanged, handler)
      return () => ipcRenderer.removeListener(IPC.browserChanged, handler)
    }
  },
  // Lesson 20: plan progress on the taskbar or dock.
  progress: {
    set: (done: number, total: number): void => ipcRenderer.send(IPC.progressSet, done, total)
  },
  // Lesson 19: the harness profile for a model.
  profile: {
    get: (choice: ModelChoice): Promise<ProfileInfo> => ipcRenderer.invoke(IPC.profileGet, choice)
  },
  // Lesson 18: when the conversation is summarized.
  compact: {
    get: (): Promise<number> => ipcRenderer.invoke(IPC.compactGet),
    set: (tokens: number): Promise<number> => ipcRenderer.invoke(IPC.compactSet, tokens)
  },
  // Lesson 17: the search index.
  index: {
    status: (): Promise<IndexStatus> => ipcRenderer.invoke(IPC.indexStatus),
    run: (): Promise<IndexStatus> => ipcRenderer.invoke(IPC.indexRun),
    onChanged: (listener: (status: IndexStatus) => void): (() => void) => {
      const handler = (_event: IpcRendererEvent, status: IndexStatus): void => listener(status)
      ipcRenderer.on(IPC.indexChanged, handler)
      return () => ipcRenderer.removeListener(IPC.indexChanged, handler)
    }
  },
  // Lesson 16: long-term memory, as one markdown file.
  memory: {
    read: (): Promise<string> => ipcRenderer.invoke(IPC.memoryRead),
    write: (text: string): Promise<void> => ipcRenderer.invoke(IPC.memoryWrite, text),
    reset: (): Promise<string> => ipcRenderer.invoke(IPC.memoryReset),
    openFolder: (): Promise<string> => ipcRenderer.invoke(IPC.memoryOpen)
  },
  // Lesson 15: skills.
  skills: {
    list: (): Promise<SkillInfo[]> => ipcRenderer.invoke(IPC.skillsList),
    openFolder: (): Promise<string> => ipcRenderer.invoke(IPC.skillsOpen)
  },
  // Lesson 14: the QuickJS interpreter switch.
  interpreter: {
    get: (): Promise<boolean> => ipcRenderer.invoke(IPC.interpreterGet),
    set: (enabled: boolean): Promise<boolean> => ipcRenderer.invoke(IPC.interpreterSet, enabled)
  },
  // Lesson 12: the Docker sandbox.
  sandbox: {
    status: (): Promise<SandboxStatus> => ipcRenderer.invoke(IPC.sandboxStatus),
    set: (enabled: boolean): Promise<SandboxStatus> => ipcRenderer.invoke(IPC.sandboxSet, enabled),
    onChanged: (listener: () => void): (() => void) => {
      const handler = (): void => listener()
      ipcRenderer.on(IPC.sandboxChanged, handler)
      return () => ipcRenderer.removeListener(IPC.sandboxChanged, handler)
    }
  },
  // Lesson 10: permission rules.
  permissions: {
    get: (): Promise<PermissionSettings> => ipcRenderer.invoke(IPC.permissionsGet),
    set: (next: PermissionSettings): Promise<PermissionSettings> =>
      ipcRenderer.invoke(IPC.permissionsSet, next)
  },
  // Lesson 08: MCP servers.
  mcp: {
    status: (): Promise<McpServerStatus[]> => ipcRenderer.invoke(IPC.mcpStatus),
    setEnabled: (name: string, enabled: boolean): Promise<McpServerStatus[]> =>
      ipcRenderer.invoke(IPC.mcpSetEnabled, name, enabled)
  },
  // Lesson 26: the middleware stack, and the audit log it writes.
  middleware: {
    list: (): Promise<string[]> => ipcRenderer.invoke(IPC.middlewareList),
    audit: (): Promise<AuditEntry[]> => ipcRenderer.invoke(IPC.auditRead)
  },
  // Lesson 33: run the agent locally, or on LangSmith.
  transport: {
    get: (): Promise<TransportSettings> => ipcRenderer.invoke(IPC.transportGet),
    set: (transport: 'local' | 'hosted', hostedUrl: string | null): Promise<TransportSettings> =>
      ipcRenderer.invoke(IPC.transportSet, transport, hostedUrl)
  },
  // Lesson 31: app updates.
  updates: {
    onState: (listener: (state: UpdateState) => void): (() => void) => {
      const handler = (_event: IpcRendererEvent, state: UpdateState): void => listener(state)
      ipcRenderer.on(IPC.updateState, handler)
      return () => ipcRenderer.removeListener(IPC.updateState, handler)
    },
    install: (): void => ipcRenderer.send(IPC.updateInstall)
  },
  // Lesson 30: API keys. Set, clear, test: never read.
  keys: {
    status: (): Promise<KeyStatus[]> => ipcRenderer.invoke(IPC.keysStatus),
    set: (name: KeyName, value: string): Promise<KeyStatus[]> =>
      ipcRenderer.invoke(IPC.keysSet, name, value),
    clear: (name: KeyName): Promise<KeyStatus[]> => ipcRenderer.invoke(IPC.keysClear, name),
    test: (name: KeyName): Promise<{ ok: boolean; message: string }> =>
      ipcRenderer.invoke(IPC.keysTest, name)
  },
  // Lesson 29: LangSmith tracing, off by default.
  tracing: {
    get: (): Promise<TracingStatus> => ipcRenderer.invoke(IPC.tracingGet),
    set: (enabled: boolean): Promise<TracingStatus> => ipcRenderer.invoke(IPC.tracingSet, enabled)
  },
  // Lesson 24: background jobs on the local Agent Server.
  jobs: {
    cancel: (threadId: string, runId: string): Promise<void> =>
      ipcRenderer.invoke(IPC.jobsCancel, threadId, runId),
    notify: (title: string, body: string, threadId: string): void =>
      ipcRenderer.send(IPC.jobsNotify, title, body, threadId),
    onOpenThread: (listener: (threadId: string) => void): (() => void) => {
      const handler = (_event: IpcRendererEvent, threadId: string): void => listener(threadId)
      ipcRenderer.on(IPC.jobsOpenThread, handler)
      return () => ipcRenderer.removeListener(IPC.jobsOpenThread, handler)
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
