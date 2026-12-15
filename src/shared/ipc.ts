// Channel names and payload types shared by main, preload and renderer.
export const IPC = {
  ping: 'app:ping',
  getTheme: 'theme:get',
  setTheme: 'theme:set',
  themeChanged: 'theme:changed',
  agentInvoke: 'agent:invoke',
  getModel: 'model:get',
  setModel: 'model:set',
  agentStream: 'agent:stream',
  agentCancel: 'agent:cancel',
  agentEvent: 'agent:event',
  protocolCommand: 'protocol:command',
  protocolEvent: 'protocol:event',
  protocolState: 'protocol:state',
  protocolCancel: 'protocol:cancel',
  protocolAttach: 'protocol:attach',
  threadsList: 'threads:list',
  threadsRename: 'threads:rename',
  threadsDelete: 'threads:delete',
  threadsChanged: 'threads:changed',
  mcpStatus: 'mcp:status',
  mcpSetEnabled: 'mcp:set-enabled',
  filesList: 'files:list',
  filesRead: 'files:read',
  filesChanged: 'files:changed',
  workspacePick: 'workspace:pick',
  workspaceOpen: 'workspace:open',
  permissionsGet: 'permissions:get',
  permissionsSet: 'permissions:set',
  attachmentRead: 'attachment:read',
  sandboxStatus: 'sandbox:status',
  sandboxSet: 'sandbox:set',
  sandboxChanged: 'sandbox:changed',
  browserInfo: 'browser:info',
  browserBounds: 'browser:bounds',
  browserChanged: 'browser:changed',
  interpreterGet: 'interpreter:get',
  interpreterSet: 'interpreter:set',
  skillsList: 'skills:list',
  skillsOpen: 'skills:open',
  memoryRead: 'memory:read',
  memoryWrite: 'memory:write',
  memoryReset: 'memory:reset',
  memoryOpen: 'memory:open',
  indexStatus: 'index:status',
  indexRun: 'index:run',
  indexChanged: 'index:changed',
  compactGet: 'compact:get',
  compactSet: 'compact:set',
  profileGet: 'profile:get',
  progressSet: 'progress:set',
  jobsCancel: 'jobs:cancel',
  jobsNotify: 'jobs:notify',
  jobsOpenThread: 'jobs:open-thread',
  middlewareList: 'middleware:list',
  auditRead: 'audit:read',
  tracingGet: 'tracing:get',
  tracingSet: 'tracing:set',
  keysStatus: 'keys:status',
  keysSet: 'keys:set',
  keysClear: 'keys:clear',
  keysTest: 'keys:test',
  threadsPaused: 'threads:paused',
  updateState: 'update:state',
  updateInstall: 'update:install',
  transportGet: 'transport:get',
  transportSet: 'transport:set'
} as const

export type ThemeSetting = 'system' | 'mocha' | 'latte'
export type ResolvedTheme = 'mocha' | 'latte'

export interface ThemeState {
  setting: ThemeSetting
  resolved: ResolvedTheme
}

export interface PingResult {
  message: string
  versions: { node: string; electron: string; chrome: string }
}

export type Provider = 'google' | 'nvidia'

export interface ModelChoice {
  provider: Provider
  model: string
}

export const MODEL_OPTIONS: (ModelChoice & { label: string })[] = [
  { provider: 'google', model: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite' },
  { provider: 'google', model: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash' },
  {
    provider: 'nvidia',
    model: 'nvidia/nemotron-3.5-lightning-30b-a3b',
    label: 'Nemotron 3.5 Lightning'
  },
  { provider: 'nvidia', model: 'nvidia/nemotron-3-ultra-550b-a55b', label: 'Nemotron 3 Ultra' }
]

export interface ToolCallInfo {
  name: string
  args: Record<string, unknown>
}

export interface ResearchBriefResult {
  topic: string
  summary: string
  keyPoints: string[]
  openQuestions: string[]
  confidence: 'low' | 'medium' | 'high'
}

export interface AgentInvokeOptions {
  brief: boolean
}

export interface AgentInvokeResult {
  model: string
  seconds: number
  reply: string
  toolCalls: ToolCallInfo[]
  files: string[]
  brief?: ResearchBriefResult
}

export interface AgentStreamRequest {
  runId: string
  message: string
}

// Everything the main process streams to the window, tagged with the run it belongs to.
export type AgentEvent =
  | { runId: string; type: 'token'; text: string }
  | { runId: string; type: 'tool-start'; id: string; name: string; args: Record<string, unknown> }
  | { runId: string; type: 'tool-end'; id: string; name: string; output: string }
  | { runId: string; type: 'done'; model: string; seconds: number }
  | { runId: string; type: 'cancelled' }
  | { runId: string; type: 'error'; message: string }

// Lesson 06: the agent streaming protocol, carried over IPC instead of HTTP.
// A protocol event as it crosses the bridge, tagged with its thread and run.
export interface ProtocolEnvelope {
  threadId: string
  runId: string
  event: {
    type: 'event'
    method: string
    seq?: number
    event_id?: string
    params: { namespace: string[]; timestamp: number; node?: string; data: unknown }
  }
}

// Lesson 07: a running run, so a reloaded window can rejoin it.
export interface ActiveRun {
  runId: string
  events: ProtocolEnvelope['event'][]
}

// One row in the thread sidebar.
export interface ThreadInfo {
  id: string
  title: string
  updatedAt: number
}

// Lesson 08: one MCP server, as the MCP screen shows it.
export interface McpServerStatus {
  name: string
  label: string
  enabled: boolean
  state: 'connected' | 'error' | 'off'
  tools: string[]
}

// Lesson 09: one file, as the Files screen lists it.
export interface FileEntry {
  path: string // the path the agent uses, like /workspace/notes.md
  size: number // bytes
}

export interface FileListing {
  workspace: string | null // the real folder on disk, if one is picked
  disk: FileEntry[] // files under /workspace/, read from disk
  scratch: FileEntry[] // every other file, kept in the thread's state
}

// Lesson 10: the rules the agent's file tools obey.
export interface PermissionSettings {
  protected: string[] // paths the agent may neither read nor write, like /workspace/.env
  readOnly: boolean // when true, the agent may read the workspace but not write to it
}

// Lesson 11: a file the user dropped into the chat, ready to send to the model.
export interface Attachment {
  name: string // the file name, shown on the chip
  mimeType: string // image/png, application/pdf, ...
  data: string // the bytes, base64 encoded
  size: number // in bytes
}

// Lesson 12: one command the agent ran in the sandbox.
export interface SandboxCommand {
  command: string
  output: string
  exitCode: number
}

// Lesson 12: what the Sandbox screen shows.
export interface SandboxStatus {
  enabled: boolean // the user turned the sandbox on
  dockerReady: boolean // Docker is installed and running
  id: string | null // the running container's name
  image: string
  history: SandboxCommand[] // the latest commands, newest last
  error: string | null
}

// Lesson 13: the agent's browser, as the window sees it.
export interface BrowserInfo {
  url: string
  title: string
  loading: boolean
}

// Lesson 13: where the browser panel sits in the window, in pixels.
export interface BrowserBounds {
  x: number
  y: number
  width: number
  height: number
}

// Lesson 15: one skill, as the Skills screen lists it.
export interface SkillInfo {
  name: string
  description: string
  source: 'built-in' | 'yours'
}

// Lesson 17: the search index over the workspace's documents.
export interface IndexStatus {
  files: number
  chunks: number
  indexing: boolean
  error: string | null
}

// Lesson 19: the harness profile that applies to a model.
export interface ProfileInfo {
  key: string // provider:model, the key deep agents looks up
  profile: string | null // the merged profile as JSON, or null when none applies
}

// Lesson 20: one item of the agent's plan, as write_todos stores it.
export interface TodoItem {
  content: string
  status: 'pending' | 'in_progress' | 'completed'
}

// Lesson 24: one background job, as deep agents keeps it in the asyncTasks channel.
export interface AsyncJob {
  taskId: string
  agentName: string
  threadId: string
  runId: string
  status:
    | 'pending'
    | 'running'
    | 'waiting'
    | 'success'
    | 'error'
    | 'cancelled'
    | 'timeout'
    | 'interrupted'
  createdAt: string
  description?: string
  updatedAt?: string
}

// Lesson 26: one line of the audit log. It never holds a tool's arguments or result.
export interface AuditEntry {
  time: string
  thread: string
  tool: string
  ms: number
  ok: boolean
  error?: string
}

// Lesson 29: LangSmith tracing. On only when the user chose it and a key is set.
export interface TracingStatus {
  enabled: boolean
  hasKey: boolean
}

// Lesson 30: the keys the app knows about, and whether each one is set.
// The value itself never crosses into the window.
export type KeyName = 'GOOGLE_API_KEY' | 'NVIDIA_API_KEY' | 'LANGSMITH_API_KEY' | 'TAVILY_API_KEY'
export interface KeyStatus {
  name: KeyName
  set: boolean
}

// Lesson 31: where an update stands.
export interface UpdateState {
  state: 'downloading' | 'ready'
  version: string
}

// Lesson 33: where the agent runs.
export interface TransportSettings {
  transport: 'local' | 'hosted'
  hostedUrl: string | null
  hasKey: boolean // a LangSmith key is set (its value never reaches the window)
}
