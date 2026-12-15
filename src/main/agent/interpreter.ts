import { createCodeInterpreterMiddleware } from '@langchain/quickjs'

// The tools the agent may call from its own code. The allowlist is a permission
// boundary: read files and check the weather, nothing that writes or spends.
// Lesson 23: and glob, so code can find the files it fans out over.
const PTC_TOOLS = ['read_file', 'glob', 'get_weather']

// An eval tool that runs JavaScript in QuickJS, compiled to WebAssembly.
// No filesystem, network, shell or clock inside, except the tools above.
export function createInterpreter(): ReturnType<typeof createCodeInterpreterMiddleware> {
  return createCodeInterpreterMiddleware({
    ptc: PTC_TOOLS,
    executionTimeoutMs: 10_000, // running JavaScript, not waiting on tools
    maxPtcCalls: 50, // tools.* calls per eval
    maxResultChars: 4000, // what goes back to the model
    // Lesson 23: now that we have subagents, code can call task() to dispatch them.
    // It's on by default; we only cap how many run at the same time.
    subagents: true,
    maxSubagentConcurrency: 10
  })
}
