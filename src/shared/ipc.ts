// Channel names and payload types shared by main, preload and renderer.
export const IPC = {
  ping: 'app:ping',
  getTheme: 'theme:get',
  setTheme: 'theme:set',
  themeChanged: 'theme:changed',
  agentInvoke: 'agent:invoke',
  getModel: 'model:get',
  setModel: 'model:set'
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
