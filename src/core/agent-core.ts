import { join } from 'node:path'
import { FilesystemBackend, type CreateDeepAgentParams } from 'deepagents'
import { todoListMiddleware } from 'langchain'
import { createModel } from '../main/agent/models'
import { SYSTEM_PROMPT } from '../main/agent/prompts'
import type { ModelChoice } from '../shared/ipc'

// Lesson 28: the part of Forge Agent that doesn't need Electron. No window, no IPC,
// no app paths: just a model, a folder to work in, the built-in skills and the approvals.
// The desktop app adds its own extras on top (browser, sandbox, MCP, memory, subagents);
// an editor like Zed gets this core through the Agent Client Protocol.

export interface CoreOptions {
  model: ModelChoice
  workspaceRoot: string // the folder the agent may read and change
  skillsDir: string // the built-in skills, read-only
}

export function coreAgentParams({ model, workspaceRoot, skillsDir }: CoreOptions): CreateDeepAgentParams {
  return {
    model: createModel(model),
    systemPrompt: SYSTEM_PROMPT,
    // Real files: an editor expects the agent to change the project it has open.
    backend: new FilesystemBackend({ rootDir: workspaceRoot, virtualMode: true }),
    skills: [skillsDir],
    middleware: [todoListMiddleware()],
    // The same rule as the app: anything that changes files waits for a yes.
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
