import { useEffect, useRef } from 'react'
import type { AsyncJob } from '../../../shared/ipc'

const LABEL: Record<AsyncJob['status'], string> = {
  pending: 'Queued',
  running: 'Running',
  waiting: 'Waiting',
  success: 'Done',
  error: 'Failed',
  cancelled: 'Cancelled',
  timeout: 'Timed out',
  interrupted: 'Stopped'
}
const ACTIVE = new Set<AsyncJob['status']>(['pending', 'running', 'waiting'])

// Lesson 24: the background jobs this thread started. Deep agents keeps them in the
// asyncTasks channel, so the panel only renders state; it never polls the server itself.
export function JobsPanel({
  jobs,
  threadId
}: {
  jobs: AsyncJob[]
  threadId: string | null
}): React.JSX.Element | null {
  // Remember each job's last status, to notice the moment one finishes.
  const seen = useRef(new Map<string, AsyncJob['status']>())
  useEffect(() => {
    for (const job of jobs) {
      const before = seen.current.get(job.taskId)
      if (before && ACTIVE.has(before) && job.status === 'success' && threadId) {
        window.forge.jobs.notify(
          'Background research finished',
          job.description ?? 'Your report is ready.',
          threadId
        )
      }
      seen.current.set(job.taskId, job.status)
    }
  }, [jobs, threadId])

  if (jobs.length === 0) return null
  return (
    <div className="mb-2 rounded-xl border border-border bg-card p-3 text-sm">
      <div className="mb-2 font-medium">Background jobs</div>
      <ul className="space-y-1.5">
        {jobs.map((job) => (
          <li key={job.taskId} className="flex items-center gap-3">
            <span
              className={`w-20 font-mono text-xs ${ACTIVE.has(job.status) ? 'text-primary' : 'text-muted-foreground'}`}
            >
              {LABEL[job.status]}
            </span>
            <span className="flex-1 truncate">{job.description ?? job.agentName}</span>
            {ACTIVE.has(job.status) && (
              <button
                className="rounded-md px-2 py-0.5 text-xs text-muted-foreground hover:bg-muted"
                onClick={() => void window.forge.jobs.cancel(job.threadId, job.runId)}
              >
                Cancel
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
