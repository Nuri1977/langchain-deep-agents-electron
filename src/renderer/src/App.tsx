import { useEffect, useState } from 'react'
import { ModelPicker } from './components/ModelPicker'
import { ThemeToggle } from './components/ThemeToggle'
import { ThreadSidebar } from './components/ThreadSidebar'
import { useTheme } from './lib/use-theme'
import { Chat } from './screens/Chat'
import { Files } from './screens/Files'
import { Permissions } from './screens/Permissions'
import { Sandbox } from './screens/Sandbox'
import { Skills } from './screens/Skills'
import { Memory } from './screens/Memory'
import { Mcp } from './screens/Mcp'
import { Playground } from './screens/Playground'
import { Middleware } from './screens/Middleware'
import { Keys } from './screens/Keys'
import { UpdateBanner } from './components/UpdateBanner'

const SCREENS = [
  'Chat',
  'Files',
  'Skills',
  'Memory',
  'Permissions',
  'Sandbox',
  'MCP',
  'Middleware',
  'Keys',
  'Playground'
] as const
const LAST_THREAD = 'forge:last-thread'

// The last open thread survives a reload and a restart.
function lastThread(): string | null {
  try {
    return localStorage.getItem(LAST_THREAD)
  } catch {
    return null
  }
}

export default function App(): React.JSX.Element {
  const { state, setTheme } = useTheme()
  const [screen, setScreen] = useState<(typeof SCREENS)[number]>('Chat')
  const [threadId, setThreadId] = useState<string | null>(lastThread)
  // A new key mounts a fresh Chat. We only change it when the user picks a
  // thread, not when a new chat gets its ID mid-run.
  const [chatKey, setChatKey] = useState(0)

  function remember(id: string | null): void {
    setThreadId(id)
    try {
      if (id) localStorage.setItem(LAST_THREAD, id)
      else localStorage.removeItem(LAST_THREAD)
    } catch {
      // storage unavailable: the app still works, it just won't remember
    }
  }

  function select(id: string | null): void {
    remember(id)
    setChatKey((k) => k + 1)
  }

  // Lesson 24: a click on a finished job's notification opens the thread that started it.
  useEffect(
    () =>
      window.forge.jobs.onOpenThread((id) => {
        setScreen('Chat')
        select(id)
      }),
    // Subscribe once; select only reads state setters, which never change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  return (
    <div className="flex h-full flex-col">
      <UpdateBanner />
      <header className="flex min-h-14 flex-wrap items-center justify-between gap-y-2 border-b border-border bg-card px-4 py-2">
        <div className="flex items-center gap-3">
          <div className="size-3 rounded-full bg-primary" />
          <h1 className="text-lg font-semibold">Forge Agent</h1>
          <nav className="ml-2 flex flex-wrap">
            {SCREENS.map((name) => (
              <button
                key={name}
                onClick={() => setScreen(name)}
                className={`rounded-md px-2 py-1.5 text-sm ${screen === name ? 'bg-muted font-medium' : 'text-muted-foreground'}`}
              >
                {name}
              </button>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-3">
          <ModelPicker />
          <ThemeToggle value={state?.setting} onChange={setTheme} />
        </div>
      </header>
      {screen === 'Chat' ? (
        <div className="flex min-h-0 flex-1">
          <ThreadSidebar selected={threadId} onSelect={select} />
          <Chat key={chatKey} threadId={threadId} onThreadId={remember} />
        </div>
      ) : screen === 'Files' ? (
        <Files threadId={threadId} />
      ) : screen === 'Skills' ? (
        <Skills />
      ) : screen === 'Memory' ? (
        <Memory />
      ) : screen === 'Permissions' ? (
        <Permissions />
      ) : screen === 'Sandbox' ? (
        <Sandbox />
      ) : screen === 'MCP' ? (
        <Mcp />
      ) : screen === 'Middleware' ? (
        <Middleware />
      ) : screen === 'Keys' ? (
        <Keys />
      ) : (
        <Playground />
      )}
    </div>
  )
}
