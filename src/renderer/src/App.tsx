import { useState } from 'react'
import { ModelPicker } from './components/ModelPicker'
import { ThemeToggle } from './components/ThemeToggle'
import { useTheme } from './lib/use-theme'
import { Chat } from './screens/Chat'
import { Playground } from './screens/Playground'

const SCREENS = ['Chat', 'Playground'] as const

export default function App(): React.JSX.Element {
  const { state, setTheme } = useTheme()
  const [screen, setScreen] = useState<(typeof SCREENS)[number]>('Chat')

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-14 items-center justify-between border-b border-border bg-card px-5">
        <div className="flex items-center gap-3">
          <div className="size-3 rounded-full bg-primary" />
          <h1 className="text-lg font-semibold">Forge Agent</h1>
          <nav className="ml-4 flex gap-1">
            {SCREENS.map((name) => (
              <button
                key={name}
                onClick={() => setScreen(name)}
                className={`rounded-md px-3 py-1.5 text-sm ${screen === name ? 'bg-muted font-medium' : 'text-muted-foreground'}`}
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
      {screen === 'Chat' ? <Chat /> : <Playground />}
    </div>
  )
}
