import { getHarnessProfile, registerHarnessProfile, serializeProfile } from 'deepagents'
import { ipcMain } from 'electron'
import { IPC, type ModelChoice, type ProfileInfo } from '../../shared/ipc'
import { profileKey } from './models'

// Per-model adjustments, applied by createDeepAgent whenever a matching model is chosen.
// Register them once, before any agent is created.
export function registerForgeProfiles(): void {
  // Every model from the openai provider is a NIM model here, and Nemotron reads text only.
  // So it never gets the screenshot tool, and it's told how to read pages instead.
  registerHarnessProfile('openai', {
    excludedTools: ['browser_screenshot'],
    systemPromptSuffix: 'You cannot see images. To read a web page, use browser_snapshot.'
  })
  // The lite model is fast and cheap: keep its answers short unless asked otherwise.
  registerHarnessProfile('google:gemini-3.5-flash-lite', {
    systemPromptSuffix: 'Keep answers under 120 words unless the user asks for detail.'
  })
}

// What applies to a model choice: the provider's profile merged with the model's.
export function profileFor(choice: ModelChoice): ProfileInfo {
  const key = profileKey(choice)
  const profile = getHarnessProfile(key)
  return { key, profile: profile ? JSON.stringify(serializeProfile(profile)) : null }
}

export function registerProfileHandlers(): void {
  ipcMain.handle(IPC.profileGet, (_event, choice: ModelChoice) => profileFor(choice))
}
