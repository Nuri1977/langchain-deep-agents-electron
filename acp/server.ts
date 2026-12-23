import { resolve } from 'node:path'
import { createFilesystemMiddleware } from 'deepagents'
import { startServer } from 'deepagents-acp'
import { coreAgentParams, repoSkillsDir } from '../src/core/agent-core'

// Lesson 28: Forge Agent inside a code editor. Zed (or any ACP client) starts this script
// and talks to it over stdin and stdout with the Agent Client Protocol.
// stdout belongs to the protocol, so this file never prints: logs go to a file.
//
// Keys come from the environment the editor starts us with (see zed-settings.example.json).

const repoRoot = resolve(__dirname, '..')
const workspaceRoot = process.env.FORGE_WORKSPACE ?? process.cwd()

const core = coreAgentParams({
  model: { provider: 'google', model: 'gemini-3.5-flash' },
  workspaceRoot,
  skillsDir: repoSkillsDir(repoRoot)
})

void startServer({
  serverName: 'forge-agent',
  serverVersion: '0.1.0',
  workspaceRoot,
  logFile: process.env.FORGE_ACP_LOG,
  // Tell the editor which keys we need, so it can ask for them in its own settings.
  authMethods: [
    {
      id: 'google',
      name: 'Gemini API key',
      type: 'env_var',
      vars: [{ name: 'GOOGLE_API_KEY', label: 'Gemini API key' }]
    }
  ],
  agents: {
    name: 'forge-agent',
    description: 'Forge Agent: plans, reads and edits files in your project, with your approval.',
    ...core,
    // Lesson 29: the ACP server doesn't pass `permissions` on to the agent. This file
    // middleware carries them, and replaces the default one, so .env stays unreadable here too.
    middleware: [
      ...(core.middleware ?? []),
      createFilesystemMiddleware({ backend: core.backend, permissions: core.permissions })
    ],
    // The ACP server asks the editor for permission before each tool call. A second pause
    // from interruptOn has no answer here: the turn just ends and nothing is written.
    interruptOn: undefined
  }
})
