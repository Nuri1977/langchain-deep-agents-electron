import type { ThemeSetting } from '../../../shared/ipc'

const OPTIONS: { value: ThemeSetting; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'mocha', label: 'Mocha' },
  { value: 'latte', label: 'Latte' }
]

interface Props {
  value?: ThemeSetting
  onChange: (value: ThemeSetting) => void
}

export function ThemeToggle({ value, onChange }: Props): React.JSX.Element {
  return (
    <div className="flex rounded-lg border border-border bg-muted p-1 text-sm">
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          onClick={() => onChange(option.value)}
          className={`rounded-md px-3 py-1 transition-colors ${
            value === option.value
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
