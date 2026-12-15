import { useState } from 'react'
import { Button } from './ui/button'

// Lesson 25: what the human-in-the-loop middleware sends when a tool call waits.
interface ActionRequest {
  name: string
  args: Record<string, unknown>
  description?: string
}
interface ReviewConfig {
  actionName: string
  allowedDecisions: ('approve' | 'edit' | 'reject' | 'respond')[]
}
export interface HitlRequest {
  actionRequests: ActionRequest[]
  reviewConfigs: ReviewConfig[]
}
type Decision =
  | { type: 'approve' }
  | { type: 'edit'; editedAction: { name: string; args: Record<string, unknown> } }
  | { type: 'reject'; message?: string }

interface Draft {
  choice: 'approve' | 'edit' | 'reject'
  args: string // JSON, for edit
  reason: string // for reject
}

// One row per waiting tool call. The model may ask for several at once, and the
// middleware wants one decision for each, in the same order.
export function ApprovalCard({
  request,
  onSubmit
}: {
  request: HitlRequest
  onSubmit: (response: { decisions: Decision[] }) => void
}): React.JSX.Element {
  const [drafts, setDrafts] = useState<Draft[]>(() =>
    request.actionRequests.map((a) => ({
      choice: 'approve',
      args: JSON.stringify(a.args, null, 2),
      reason: ''
    }))
  )
  const [error, setError] = useState<string | null>(null)

  function allowed(name: string): ReviewConfig['allowedDecisions'] {
    return (
      request.reviewConfigs.find((c) => c.actionName === name)?.allowedDecisions ?? [
        'approve',
        'reject'
      ]
    )
  }

  function update(i: number, patch: Partial<Draft>): void {
    setDrafts((d) => d.map((draft, j) => (j === i ? { ...draft, ...patch } : draft)))
  }

  function submit(): void {
    try {
      const decisions = request.actionRequests.map((action, i): Decision => {
        const d = drafts[i]
        if (d.choice === 'edit') {
          return { type: 'edit', editedAction: { name: action.name, args: JSON.parse(d.args) } }
        }
        if (d.choice === 'reject') return { type: 'reject', message: d.reason || undefined }
        return { type: 'approve' }
      })
      onSubmit({ decisions })
    } catch {
      setError('The edited arguments are not valid JSON.')
    }
  }

  return (
    <div className="mb-3 rounded-xl border-2 border-primary bg-card p-4 text-sm">
      <div className="mb-3 font-medium">Waiting for your approval</div>
      <div className="space-y-4">
        {request.actionRequests.map((action, i) => (
          <div key={i} className="rounded-lg border border-border p-3">
            <div className="mb-2 flex items-center gap-2">
              <span className="font-mono">{action.name}</span>
              <div className="ml-auto flex gap-1">
                {(['approve', 'edit', 'reject'] as const)
                  .filter((c) => allowed(action.name).includes(c))
                  .map((c) => (
                    <button
                      key={c}
                      onClick={() => update(i, { choice: c })}
                      className={`rounded-md px-2 py-0.5 text-xs capitalize ${drafts[i].choice === c ? 'bg-muted font-medium' : 'text-muted-foreground'}`}
                    >
                      {c}
                    </button>
                  ))}
              </div>
            </div>
            {drafts[i].choice === 'edit' ? (
              <textarea
                className="h-40 w-full rounded-md border border-border bg-background p-2 font-mono text-xs"
                value={drafts[i].args}
                onChange={(e) => update(i, { args: e.target.value })}
              />
            ) : (
              <pre className="max-h-40 overflow-auto rounded-md bg-muted p-2 font-mono text-xs">
                {JSON.stringify(action.args, null, 2)}
              </pre>
            )}
            {drafts[i].choice === 'reject' && (
              <input
                className="mt-2 w-full rounded-md border border-border bg-background px-2 py-1"
                placeholder="Why? The agent reads this and tries another way."
                value={drafts[i].reason}
                onChange={(e) => update(i, { reason: e.target.value })}
              />
            )}
          </div>
        ))}
      </div>
      {error && <p className="mt-2 text-destructive">{error}</p>}
      <div className="mt-3 flex justify-end">
        <Button size="sm" onClick={submit}>
          Send decisions
        </Button>
      </div>
    </div>
  )
}
