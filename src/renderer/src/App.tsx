import { ModelPicker } from './components/ModelPicker'
import { ThemeToggle } from './components/ThemeToggle'
import { useTheme } from './lib/use-theme'
import { Playground } from './screens/Playground'

export default function App(): React.JSX.Element {
  const { state, setTheme } = useTheme()

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-14 items-center justify-between border-b border-border bg-card px-5">
        <div className="flex items-center gap-3">
          <div className="size-3 rounded-full bg-primary" />
          <h1 className="text-lg font-semibold">Forge Agent</h1>
        </div>
        <div className="flex items-center gap-3">
          <ModelPicker />
          <ThemeToggle value={state?.setting} onChange={setTheme} />
        </div>
      </header>
      <Playground />
    </div>
  )
}
