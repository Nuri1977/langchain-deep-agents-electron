import { useEffect, useState } from 'react'
import { MODEL_OPTIONS, type ModelChoice, type ProfileInfo } from '../../../shared/ipc'

export function ModelPicker(): React.JSX.Element {
  const [choice, setChoice] = useState<ModelChoice | null>(null)
  // Lesson 19: the harness profile that applies to the chosen model.
  const [profile, setProfile] = useState<ProfileInfo | null>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    window.forge.model.get().then(setChoice)
  }, [])

  useEffect(() => {
    if (choice) void window.forge.profile.get(choice).then(setProfile)
  }, [choice])

  async function change(model: string): Promise<void> {
    const option = MODEL_OPTIONS.find((o) => o.model === model)!
    setChoice(await window.forge.model.set({ provider: option.provider, model: option.model }))
  }

  return (
    <div className="relative flex items-center gap-2">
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
      <button
        onClick={() => setOpen((o) => !o)}
        className={`rounded-lg px-2 py-1 font-mono text-xs ${profile?.profile ? 'bg-primary/20' : 'bg-muted'}`}
      >
        {profile?.profile ? 'profile' : 'no profile'}
      </button>
      {open && profile && (
        <pre className="absolute right-0 top-10 z-10 w-96 whitespace-pre-wrap rounded-xl border border-border bg-card p-3 font-mono text-xs shadow-lg">
          {profile.key}
          {'\n\n'}
          {profile.profile
            ? JSON.stringify(JSON.parse(profile.profile), null, 2)
            : 'No profile applies.'}
        </pre>
      )}
    </div>
  )
}
