import { app } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ModelChoice, PermissionSettings, ThemeSetting } from '../shared/ipc'

export interface Settings {
  theme: ThemeSetting
  model: ModelChoice
  mcpEnabled: string[] // names of the MCP servers to connect
  workspace: string | null // the folder the agent sees as /workspace/
  permissions: PermissionSettings
  sandbox: boolean // Lesson 12: run the agent's code in a Docker sandbox
  interpreter: boolean // Lesson 14: let the agent compose tools with JavaScript
  compactAt: number // Lesson 18: summarize the conversation past this many tokens
  tracing: boolean // Lesson 29: send traces to LangSmith (off until the user turns it on)
  transport: 'local' | 'hosted' // Lesson 33: run the agent here, or on LangSmith
  hostedUrl: string | null // Lesson 33: the deployment URL that mda deploy printed
}

const DEFAULTS: Settings = {
  theme: 'system',
  model: { provider: 'google', model: 'gemini-3.5-flash-lite' },
  mcpEnabled: ['docs', 'local'],
  workspace: null,
  permissions: { protected: ['/workspace/.env', '/workspace/secrets/**'], readOnly: false },
  sandbox: false,
  interpreter: true,
  compactAt: 170_000,
  tracing: false,
  transport: 'local',
  hostedUrl: null
}
const settingsFile = (): string => join(app.getPath('userData'), 'settings.json')

export function loadSettings(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(readFileSync(settingsFile(), 'utf8')) }
  } catch {
    return { ...DEFAULTS }
  }
}

export function saveSettings(patch: Partial<Settings>): Settings {
  const next = { ...loadSettings(), ...patch }
  writeFileSync(settingsFile(), JSON.stringify(next, null, 2))
  return next
}
