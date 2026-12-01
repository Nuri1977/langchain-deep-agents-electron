// Channel names and payload types shared by main, preload and renderer.
export const IPC = {
  ping: 'app:ping',
  getTheme: 'theme:get',
  setTheme: 'theme:set',
  themeChanged: 'theme:changed',
  agentInvoke: 'agent:invoke'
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

export interface ToolCallInfo {
  name: string
  args: Record<string, unknown>
}

export interface AgentInvokeResult {
  reply: string
  toolCalls: ToolCallInfo[]
  files: string[]
}
