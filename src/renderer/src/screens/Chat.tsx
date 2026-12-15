import { useMemo, useState } from 'react'
import { AIMessage, HumanMessage, type BaseMessage } from '@langchain/core/messages'
import { useStream } from '@langchain/react'
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton
} from '../components/ai-elements/conversation'
import { Message, MessageContent, MessageResponse } from '../components/ai-elements/message'
import { ToolCard } from '../components/ToolCard'
import { BrowserPanel } from '../components/BrowserPanel'
import { ContextMeter } from '../components/ContextMeter'
import { TodoPanel } from '../components/TodoPanel'
import { SubagentCard } from '../components/SubagentCard'
import { JobsPanel } from '../components/JobsPanel'
import { ApprovalCard, type HitlRequest } from '../components/ApprovalCard'
import type { AsyncJob, TodoItem } from '../../../shared/ipc'
import { IpcAgentAdapter } from '../lib/ipc-agent-adapter'
import { useRunHealth } from '../lib/use-run-health'
import type { Attachment } from '../../../shared/ipc'

// A slash and a skill name, at the start or after a space: /weather-brief
const SKILL_REFERENCE = /(?<!\S)\/([a-z0-9-]+)/g

interface ChatProps {
  threadId: string | null // null: a new chat, the thread is created on the first message
  onThreadId: (threadId: string) => void
}

export function Chat({ threadId, onThreadId }: ChatProps): React.JSX.Element {
  // Create the transport once. Recreating it would close the stream.
  // Chat remounts when you pick another thread, so the thread here never changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const transport = useMemo(() => new IpcAgentAdapter(threadId), [])
  // With a thread ID, useStream loads that thread, and rejoins a running run.
  const stream = useStream({ transport, threadId, onThreadId })
  const [text, setText] = useState('')
  // Lesson 32: Research mode pins the deep-research skill to every message.
  const [research, setResearch] = useState(false)
  const [stopped, setStopped] = useState('') // partial answer kept on screen after Stop
  // Lesson 11: files waiting to be sent, and whether a drag is over the window.
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [dragging, setDragging] = useState(false)
  const [attachError, setAttachError] = useState<string | null>(null)
  // Lesson 13: the browser panel opens by itself once the agent browses,
  // unless the user opened or closed it by hand.
  const [panel, setPanel] = useState<'auto' | 'open' | 'closed'>('auto')
  const browsing = stream.toolCalls.some((call) => call.name.startsWith('browser_'))
  const showBrowser = panel === 'open' || (panel === 'auto' && browsing)
  // Lesson 22: the subagents in this thread, keyed by the task call that started them.
  const subagents = new Map([...stream.subagents.values()].map((s) => [s.id, s]))
  // Lesson 27: offline, and why the last run failed.
  const { online, runError, clearError } = useRunHealth(stream.threadId ?? threadId)

  // Turn dropped or picked files into attachments. The main process reads the bytes.
  async function addFiles(files: FileList): Promise<void> {
    setAttachError(null)
    for (const file of Array.from(files)) {
      try {
        const attachment = await window.forge.attachments.read(
          window.forge.attachments.pathFor(file)
        )
        setAttachments((list) => [...list, attachment])
      } catch (err) {
        setAttachError(err instanceof Error ? err.message.replace(/^.*Error: /, '') : String(err))
      }
    }
  }

  function send(): void {
    if ((!text.trim() && attachments.length === 0) || stream.isLoading) return
    clearError()
    // With attachments, the message is a list of standard content blocks:
    // one text block, then one image or file block per attachment.
    const content = attachments.length
      ? [
          { type: 'text', text: text || 'Describe the attached files.' },
          ...attachments.map((a) => ({
            type: a.mimeType.startsWith('image/') ? 'image' : 'file',
            mimeType: a.mimeType,
            data: a.data
          }))
        ]
      : text
    // output_version v1 tells the provider these are standard blocks, not its own format.
    const metadata = attachments.length ? { response_metadata: { output_version: 'v1' } } : {}
    // Lesson 15: /skill-name pins that skill. skillsMetadata: null re-reads the skill
    // folders, so skills you add or edit show up on the next message.
    const pinnedSkills = [...text.matchAll(SKILL_REFERENCE)].map((m) => m[1])
    if (research && !pinnedSkills.includes('deep-research')) pinnedSkills.push('deep-research')
    stream.submit({
      messages: [{ type: 'human', content, ...metadata }],
      pinnedSkills,
      skillsMetadata: null
    } as never)
    setText('')
    setAttachments([])
    setStopped('')
  }

  // Stop: abort the run in the main process, then let useStream settle.
  // cancel: false, because there is no server URL for it to call.
  function stop(): void {
    const last = stream.messages.at(-1)
    if (last && AIMessage.isInstance(last)) setStopped(last.text)
    transport.cancel()
    void stream.stop({ cancel: false })
  }

  return (
    <div className="flex flex-1 overflow-hidden">
      <main
        className={`relative mx-auto flex min-w-0 max-w-4xl flex-1 flex-col overflow-hidden px-8 pb-6 ${dragging ? 'ring-2 ring-primary' : ''}`}
        // Lesson 11: the whole chat is a drop zone.
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          void addFiles(e.dataTransfer.files)
        }}
      >
        {/* Lesson 18: the latest model call's input tokens are the size of the context. */}
        <ContextMeter used={contextTokens(stream.messages)} />
        {/* Lesson 20: the plan lives in the agent's state, in the todos channel. */}
        <TodoPanel todos={(stream.values as { todos?: TodoItem[] })?.todos ?? []} />
        {/* Lesson 24: background jobs live in the asyncTasks channel, keyed by task ID. */}
        <JobsPanel
          jobs={Object.values(
            (stream.values as { asyncTasks?: Record<string, AsyncJob> })?.asyncTasks ?? {}
          )}
          threadId={threadId}
        />
        {/* Lesson 25: a paused run's open questions. One card per interrupt. */}
        {stream.interrupts.map((interrupt) => (
          <ApprovalCard
            key={interrupt.id}
            request={interrupt.value as HitlRequest}
            onSubmit={(response) => void stream.respond(response, { interruptId: interrupt.id! })}
          />
        ))}
        <Conversation>
          <ConversationContent>
            {stream.messages.length === 0 && (
              <ConversationEmptyState
                title="Start a conversation"
                description="Forge Agent keeps the whole thread in context."
              />
            )}
            {stream.messages.map((msg, i) => {
              // Lesson 15: a pinned skill arrives as a message. Show a chip, not the whole file.
              const skill = HumanMessage.isInstance(msg) ? pinnedSkill(msg) : null
              if (skill) {
                return (
                  <div
                    key={msg.id ?? i}
                    className="self-end font-mono text-xs text-muted-foreground"
                  >
                    pinned skill · {skill}
                  </div>
                )
              }
              if (HumanMessage.isInstance(msg)) {
                return (
                  <Message key={msg.id ?? i} from="user">
                    <MessageContent>
                      <Thumbnails content={msg.content} />
                      {msg.text}
                    </MessageContent>
                  </Message>
                )
              }
              if (AIMessage.isInstance(msg) && (msg.text || msg.tool_calls?.length)) {
                return (
                  <Message key={msg.id ?? i} from="assistant">
                    <MessageContent>
                      {/* The live cards for the tool calls in this message. */}
                      {stream.toolCalls
                        .filter((call) => msg.tool_calls?.some((c) => c.id === call.callId))
                        .map((call) =>
                          // Lesson 22: a task call that started a subagent gets a subagent card.
                          subagents.has(call.callId) ? (
                            <SubagentCard
                              key={call.callId}
                              stream={stream}
                              subagent={subagents.get(call.callId)!}
                            />
                          ) : (
                            <ToolCard key={call.callId} call={call} />
                          )
                        )}
                      {msg.text && <MessageResponse>{msg.text}</MessageResponse>}
                    </MessageContent>
                  </Message>
                )
              }
              return null
            })}
            {stopped && (
              <Message from="assistant">
                <MessageContent>
                  <MessageResponse>{stopped}</MessageResponse>
                  <span className="font-mono text-xs text-muted-foreground">
                    Stopped · not saved to the thread
                  </span>
                </MessageContent>
              </Message>
            )}
          </ConversationContent>
          <ConversationScrollButton />
        </Conversation>

        {/* Lesson 27: say it when the network is gone, or a run failed after its retries. */}
        {!online && (
          <div className="mt-3 rounded-md border border-border bg-muted px-3 py-2 text-sm">
            You&apos;re offline. Messages will fail until the connection is back.
          </div>
        )}
        {runError && (
          <div className="mt-3 rounded-md border border-destructive px-3 py-2 text-sm text-destructive">
            The run stopped: {runError}
          </div>
        )}

        {attachments.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {attachments.map((a, i) => (
              <span
                key={i}
                className="flex items-center gap-2 rounded-lg bg-muted px-2 py-1 text-xs"
              >
                {a.mimeType.startsWith('image/') ? (
                  <img
                    src={`data:${a.mimeType};base64,${a.data}`}
                    alt={a.name}
                    className="h-8 w-8 rounded object-cover"
                  />
                ) : (
                  <span className="rounded bg-primary/20 px-1.5 py-0.5 font-mono">PDF</span>
                )}
                <span className="font-mono">{a.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachments((list) => list.filter((_, j) => j !== i))}
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
        )}
        {attachError && <p className="mt-2 text-sm text-destructive">{attachError}</p>}

        <form
          onSubmit={(e) => {
            e.preventDefault()
            send()
          }}
          className="mt-3 flex gap-3 rounded-2xl border border-border bg-card p-3"
        >
          <label className="cursor-pointer rounded-lg bg-muted px-3 py-2 text-sm">
            Attach
            <input
              type="file"
              multiple
              accept="image/*,application/pdf"
              className="hidden"
              onChange={(e) => {
                if (e.target.files) void addFiles(e.target.files)
                e.target.value = ''
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => setPanel(showBrowser ? 'closed' : 'open')}
            className="rounded-lg bg-muted px-3 py-2 text-sm"
          >
            Browser
          </button>
          {/* Lesson 32: deep research, in rounds, with a report saved under reports/. */}
          <button
            type="button"
            onClick={() => setResearch((r) => !r)}
            className={`rounded-lg px-3 py-2 text-sm ${research ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}
            title="Pin the deep-research skill: plan, research in up to 3 rounds, review, save a report"
          >
            Research
          </button>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={research ? 'What should I research in depth?' : 'Message Forge Agent…'}
            className="flex-1 bg-transparent px-2 outline-none"
          />
          {stream.isLoading ? (
            <button
              type="button"
              onClick={stop}
              className="rounded-lg bg-muted px-5 py-2 font-medium"
            >
              Stop
            </button>
          ) : (
            <button
              type="submit"
              className="rounded-lg bg-primary px-5 py-2 font-medium text-primary-foreground"
            >
              Send
            </button>
          )}
        </form>
      </main>
      {showBrowser && <BrowserPanel onClose={() => setPanel('closed')} />}
    </div>
  )
}

// Lesson 11: small previews of the images a user message carried.
function Thumbnails({ content }: { content: unknown }): React.JSX.Element | null {
  if (!Array.isArray(content)) return null
  const media = content.filter((b) => b?.type === 'image' || b?.type === 'file')
  if (media.length === 0) return null
  return (
    <div className="mb-2 flex flex-wrap gap-2">
      {media.map((b, i) =>
        b.type === 'image' ? (
          <img
            key={i}
            src={`data:${b.mimeType};base64,${b.data}`}
            alt=""
            className="h-24 rounded-lg"
          />
        ) : (
          <span key={i} className="rounded bg-primary/20 px-2 py-1 font-mono text-xs">
            PDF
          </span>
        )
      )}
    </div>
  )
}

// Lesson 15: the skill a pinned-skill message carries. Its metadata may not survive
// the live stream, so fall back to the <skill name="..."> wrapper the docs define.
function pinnedSkill(msg: HumanMessage): string | null {
  const meta = (msg.additional_kwargs as { skill?: { name?: string } })?.skill
  if (meta?.name) return meta.name
  return /^<skill name="([^"]+)"/.exec(msg.text)?.[1] ?? null
}

// Lesson 18: the context size is the input tokens of the latest model call.
function contextTokens(messages: BaseMessage[]): number {
  for (let i = messages.length - 1; i >= 0; i--) {
    const usage = (messages[i] as AIMessage).usage_metadata
    if (AIMessage.isInstance(messages[i]) && usage) return usage.input_tokens
  }
  return 0
}
