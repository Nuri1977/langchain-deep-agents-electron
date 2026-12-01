import { useEffect, useState } from 'react'
import { MODEL_OPTIONS, type ModelChoice } from '../../../shared/ipc'

export function ModelPicker(): React.JSX.Element {
  const [choice, setChoice] = useState<ModelChoice | null>(null)

  useEffect(() => {
    window.forge.model.get().then(setChoice)
  }, [])

  async function change(model: string): Promise<void> {
    const option = MODEL_OPTIONS.find((o) => o.model === model)!
    setChoice(await window.forge.model.set({ provider: option.provider, model: option.model }))
  }

  return (
    <select
      aria-label="Model"
      value={choice?.model ?? ''}
      onChange={(e) => change(e.target.value)}
      className="rounded-lg border border-border bg-muted px-3 py-1.5 text-sm outline-none focus:border-ring"
    >
      <optgroup label="Google Gemini">
        {MODEL_OPTIONS.filter((o) => o.provider === 'google').map((o) => (
          <option key={o.model} value={o.model}>
            {o.label}
          </option>
        ))}
      </optgroup>
      <optgroup label="NVIDIA NIM">
        {MODEL_OPTIONS.filter((o) => o.provider === 'nvidia').map((o) => (
          <option key={o.model} value={o.model}>
            {o.label}
          </option>
        ))}
      </optgroup>
    </select>
  )
}
