import { useEffect, useState } from 'react'
import type { SkillInfo } from '../../../shared/ipc'

// The Skills screen: what the agent can load on demand, and where to add your own.
export function Skills(): React.JSX.Element {
  const [skills, setSkills] = useState<SkillInfo[]>([])

  useEffect(() => {
    void window.forge.skills.list().then(setSkills)
  }, [])

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 overflow-auto p-8">
      <h2 className="text-xl font-semibold">Skills</h2>
      <p className="text-sm text-muted-foreground">
        The agent sees each skill&apos;s name and description, and reads the rest only when a task
        needs it. Type /name in the chat to make it use one.
      </p>
      <div className="flex gap-2">
        <button
          onClick={() => void window.forge.skills.openFolder()}
          className="rounded-lg bg-primary px-4 py-1.5 text-sm text-primary-foreground"
        >
          Open my skills folder
        </button>
        <button
          onClick={() => void window.forge.skills.list().then(setSkills)}
          className="rounded-lg bg-muted px-4 py-1.5 text-sm"
        >
          Refresh
        </button>
      </div>
      <ul className="space-y-3">
        {skills.map((skill) => (
          <li key={skill.name} className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-3">
              <span className="font-mono font-medium">/{skill.name}</span>
              <span className="ml-auto rounded bg-muted px-2 text-xs">{skill.source}</span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{skill.description}</p>
          </li>
        ))}
      </ul>
    </main>
  )
}
