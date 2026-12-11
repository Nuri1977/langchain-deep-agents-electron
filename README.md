# LangChain Deep Agents Electron

Companion code for the Dev Forge YouTube course **LangChain Deep Agents Electron**: we build **Forge Agent**, a desktop AI agent app with Electron, React and TypeScript on top of the [LangChain Deep Agents SDK](https://docs.langchain.com/oss/javascript/deepagents/overview).

You pick a folder on your computer, and the agent plans the work, researches, hands tasks to helper agents, edits your files after you approve, browses in a built-in browser, and remembers you between sessions.

## How this repository works

- **One commit per lesson** on `main`, with the message `Lesson NN: <title>`.
- **One annotated tag per lesson** on that commit, so you can jump to the exact code from any video:

```bash
git clone https://github.com/Nuri1977/langchain-deep-agents-electron
cd langchain-deep-agents-electron
git checkout ep-05-streaming                      # code exactly as shown in Lesson 5
git diff ep-04-customization..ep-05-streaming     # what Lesson 5 changed
```

- Each lesson's notes (docs pages shown, what we build, callouts) are in [`docs/episodes/`](./docs/episodes/).
- Tags are never moved. If an old lesson needs a fix later, it gets an extra tag such as `ep-07-threads-v2`.

## Stack

| Layer                                                   | What runs there                                                                             |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| **Main process** (Node.js)                              | `createDeepAgent`, tools, MCP, backends on your folder, SQLite threads and memory, API keys |
| **Preload** (sandboxed)                                 | A small, typed `window.forge` IPC bridge                                                    |
| **Renderer** (React 19, Tailwind 4, shadcn/AI Elements) | `@langchain/react` `useStream` with a custom IPC transport, Catppuccin Mocha/Latte theme    |

Models: **Google Gemini** (default) and **NVIDIA NIM** (OpenAI-compatible).

## Before Lesson 1

- Node.js 22 or newer, pnpm, Git and VS Code (macOS, Windows or Linux)
- `GOOGLE_API_KEY` from [Google AI Studio](https://aistudio.google.com/) and `NVIDIA_API_KEY` from the [NVIDIA API catalog](https://build.nvidia.com/)

## Lessons

| #   | Lesson                                                                 | Tag                         |
| --- | ---------------------------------------------------------------------- | --------------------------- |
| 00  | What a Deep Agent Harness Is — and Why We Build It as a Desktop App    | `ep-00-overview`            |
| 01  | Project Setup: Electron 45 + electron-vite + React + deepagents        | `ep-01-setup`               |
| 02  | Your First Deep Agent in the Electron Main Process                     | `ep-02-quickstart`          |
| 03  | Models: Gemini & NVIDIA NIM, Strings vs Instances                      | `ep-03-models`              |
| 04  | Customize: System Prompt, Structured Responses & State                 | `ep-04-customization`       |
| 05  | Streaming & Event Streaming over IPC                                   | `ep-05-streaming`           |
| 06  | A Desktop Chat UI: useStream with a Custom IPC Transport + AI Elements | `ep-06-chat-ui`             |
| 07  | Threads That Survive a Restart: SQLite Checkpointer & Thread Sidebar   | `ep-07-threads`             |
| 08  | Tools & MCP with Live Tool Cards                                       | `ep-08-tools-mcp`           |
| 09  | Backends: A Real Workspace Folder + the Virtual Filesystem             | `ep-09-backends`            |
| 10  | Permissions: Protect the User's Files                                  | `ep-10-permissions`         |
| 11  | Multimodal: Drag-and-Drop Images & PDFs                                | `ep-11-multimodal`          |
| 12  | Sandboxes: Run Code Safely from a Desktop App                          | `ep-12-sandboxes`           |
| 13  | Browser Use: An Embedded Browser the Agent Drives                      | `ep-13-browser-use`         |
| 14  | Interpreters: Compose Tools from Code                                  | `ep-14-interpreters`        |
| 15  | Skills: Progressive Disclosure on Demand                               | `ep-15-skills`              |
| 16  | Long-Term Memory with AGENTS.md & a Local Store                        | `ep-16-memory`              |
| 17  | Retrieval: Search the User's Documents                                 | `ep-17-retrieval`           |
| 18  | Context Engineering: Summarization, Offloading & a Token Meter         | `ep-18-context-engineering` |
| 19  | Harness Profiles: Per-Model Defaults                                   | `ep-19-profiles`            |
| 20  | Planning Made Visible: The Live Todo Panel                             | `ep-20-planning`            |
| 21  | Subagents: A Researcher & a Critic                                     | `ep-21-subagents`           |
| 22  | Live Subagent Cards                                                    | `ep-22-subagent-cards`      |
| 23  | Dynamic Subagents: Fan-Out from Code                                   | `ep-23-dynamic-subagents`   |
| 24  | Async Subagents: Background Jobs on the Desktop                        | `ep-24-async-subagents`     |
| 25  | Human-in-the-Loop: Approve, Edit, Reject                               | `ep-25-human-in-the-loop`   |
| 26  | Middleware: Prebuilt & Custom                                          | `ep-26-middleware`          |
| 27  | Fault Tolerance: Retries, Fallbacks & Call Limits                      | `ep-27-fault-tolerance`     |
| 28  | Protocols: ACP for Editors & AG-UI                                     | `ep-28-protocols`           |
| 29  | Trace It & Test It: LangSmith + Vitest Evals                           | `ep-29-tracing-evals`       |
| 30  | Going to Production on the Desktop: Key Vault, Durability & Security   | `ep-30-going-to-production` |
| 31  | Package & Ship: Installers, Signing & Auto-Update                      | `ep-31-packaging`           |
| 32  | Capstone: A Deep Research Desktop Agent End to End                     | `ep-32-capstone-research`   |
| 33  | Bonus: Managed Deep Agents — Same Desktop UI, Hosted Harness           | `ep-33-managed-deep-agents` |

Recorded in December 2026 against `deepagents` 1.17.1. Versions are pinned in each lesson's `package.json`.
