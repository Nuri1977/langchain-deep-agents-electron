import { app, ipcMain, shell } from 'electron'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { listSkills } from 'deepagents'
import { IPC, type SkillInfo } from '../shared/ipc'

// Skills that ship with the app. In development they sit in the project's resources
// folder; in an installed app, electron-builder copies them next to the app.
export function builtinSkillsDir(): string {
  return app.isPackaged
    ? join(process.resourcesPath, 'skills')
    : join(app.getAppPath(), 'resources', 'skills')
}

// Skills the user adds: one folder per skill, each with a SKILL.md.
export function userSkillsDir(): string {
  const dir = join(app.getPath('userData'), 'skills')
  mkdirSync(dir, { recursive: true })
  return dir
}

export function registerSkillsHandlers(): void {
  // The same discovery the agent does: read every SKILL.md's frontmatter.
  ipcMain.handle(IPC.skillsList, (): SkillInfo[] =>
    listSkills({ projectSkillsDir: builtinSkillsDir(), userSkillsDir: userSkillsDir() }).map(
      (skill) => ({
        name: skill.name,
        description: skill.description,
        source: skill.source === 'project' ? 'built-in' : 'yours'
      })
    )
  )
  ipcMain.handle(IPC.skillsOpen, () => shell.openPath(userSkillsDir()))
}
