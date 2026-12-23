import { join } from 'node:path'
import {
  FilesystemBackend,
  type CreateDeepAgentParams,
  type FilesystemPermission
} from 'deepagents'
import { todoListMiddleware } from 'langchain'
import { retryModelCalls } from '../main/agent/middleware/fault-tolerance'
import { createModel } from '../main/agent/models'
import { SYSTEM_PROMPT } from '../main/agent/prompts'
import type { ModelChoice } from '../shared/ipc'

// Lesson 28: the part of Forge Agent that doesn't need Electron. No window, no IPC,
// no app paths: just a model, a folder to work in, the built-in skills and the approvals.
// The desktop app adds its own extras on top (browser, sandbox, MCP, memory, subagents);
// an editor like Zed gets this core through the Agent Client Protocol.

// Lesson 29: the same protection the app gives /workspace/.env, for any project folder.
export const PROTECT_SECRETS: FilesystemPermission = {
  operations: ['read', 'write'],
  paths: ['/.env', '/**/.env', '/.env.*', '/**/.env.*', '/secrets/**'],
  mode: 'deny'
}

export interface CoreOptions {
  model: ModelChoice
  workspaceRoot: string // the folder the agent may read and change
  skillsDir: string // the built-in skills, read-only
}

type CoreParams = Pick<
  CreateDeepAgentParams,
  'model' | 'systemPrompt' | 'backend' | 'skills' | 'middleware' | 'permissions' | 'interruptOn'
>

export function coreAgentParams({ model, workspaceRoot, skillsDir }: CoreOptions): CoreParams {
  return {
    model: createModel(model),
    systemPrompt: SYSTEM_PROMPT,
    // Real files: an editor expects the agent to change the project it has open.
    backend: new FilesystemBackend({ rootDir: workspaceRoot, virtualMode: true }),
    skills: [skillsDir],
    // The models don't retry on their own (Lesson 27), so the core adds it here.
    middleware: [todoListMiddleware(), retryModelCalls('error')],
    // The same rule as the app: anything that changes files waits for a yes.
    // Secrets stay secret: the agent can neither read nor write them.
    permissions: [PROTECT_SECRETS],
    interruptOn: {
      write_file: { allowedDecisions: ['approve', 'edit', 'reject'] },
      edit_file: { allowedDecisions: ['approve', 'edit', 'reject'] }
    }
  }
}

// Where the built-in skills live when running from the repository.
export function repoSkillsDir(repoRoot: string): string {
  return join(repoRoot, 'resources', 'skills')
}
