import { useCallback, useEffect, useState } from 'react'
import type { FileEntry, FileListing } from '../../../shared/ipc'
import { IndexPanel } from '../components/IndexPanel'

const EMPTY: FileListing = { workspace: null, disk: [], scratch: [] }

function size(bytes: number): string {
  return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`
}

// One list of files, with a heading: the disk side or the scratch side.
function FileList(props: {
  title: string
  files: FileEntry[]
  open: string | null
  onOpen: (path: string) => void
}): React.JSX.Element {
  return (
    <section className="space-y-1">
      <h3 className="px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {props.title}
      </h3>
      {props.files.length === 0 && <p className="px-2 text-sm text-muted-foreground">No files</p>}
      {props.files.map((file) => (
        <button
          key={file.path}
          onClick={() => props.onOpen(file.path)}
          className={`flex w-full gap-2 rounded-md px-2 py-1 text-left font-mono text-xs ${props.open === file.path ? 'bg-muted' : ''}`}
        >
          <span className="truncate">{file.path}</span>
          <span className="ml-auto shrink-0 text-muted-foreground">{size(file.size)}</span>
        </button>
      ))}
    </section>
  )
}

// The Files screen: the agent's filesystem, real folder and scratch pad side by side.
export function Files({ threadId }: { threadId: string | null }): React.JSX.Element {
  const [listing, setListing] = useState<FileListing>(EMPTY)
  const [open, setOpen] = useState<string | null>(null)
  const [content, setContent] = useState('')

  const refresh = useCallback(() => window.forge.files.list(threadId).then(setListing), [threadId])

  // Load now, and again whenever something changes on disk.
  useEffect(() => {
    void window.forge.files.list(threadId).then(setListing)
    return window.forge.files.onChanged(() => void refresh())
  }, [threadId, refresh])

  // Re-read the open file when the listing changes, so the viewer stays current.
  useEffect(() => {
    if (open) void window.forge.files.read(threadId, open).then(setContent)
  }, [open, listing, threadId])

  async function pick(): Promise<void> {
    await window.forge.files.pickWorkspace()
    setOpen(null)
    await refresh()
  }

  return (
    <div className="flex min-h-0 flex-1">
      <aside className="flex w-96 flex-col gap-4 overflow-auto border-r border-border bg-card p-4">
        <div className="space-y-2">
          <p className="truncate font-mono text-xs text-muted-foreground">
            {listing.workspace ?? 'No workspace folder yet'}
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => void pick()}
              className="rounded-lg bg-primary px-3 py-1.5 text-sm text-primary-foreground"
            >
              Choose folder
            </button>
            {listing.workspace && (
              <button
                onClick={() => void window.forge.files.openWorkspace()}
                className="rounded-lg bg-muted px-3 py-1.5 text-sm"
              >
                Open folder
              </button>
            )}
            <button
              onClick={() => void refresh()}
              className="ml-auto rounded-lg bg-muted px-3 py-1.5 text-sm"
            >
              Refresh
            </button>
          </div>
        </div>
        {listing.workspace && <IndexPanel />}
        <FileList title="Workspace · on disk" files={listing.disk} open={open} onOpen={setOpen} />
        <FileList
          title="Scratch · this thread"
          files={listing.scratch}
          open={open}
          onOpen={setOpen}
        />
      </aside>
      <main className="flex min-w-0 flex-1 flex-col">
        {open ? (
          <>
            <div className="border-b border-border px-5 py-3 font-mono text-sm">{open}</div>
            {content.startsWith('data:image/') ? (
              // Lesson 11: images get a real preview.
              <img
                src={content}
                alt={open}
                className="m-5 max-h-full max-w-full self-start rounded-lg"
              />
            ) : (
              <pre className="flex-1 overflow-auto whitespace-pre-wrap p-5 font-mono text-sm">
                {content}
              </pre>
            )}
          </>
        ) : (
          <p className="m-auto text-sm text-muted-foreground">Pick a file to view it</p>
        )}
      </main>
    </div>
  )
}
