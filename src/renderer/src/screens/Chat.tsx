import { useMemo, useState } from 'react'
import { AIMessage, HumanMessage } from '@langchain/core/messages'
import { useStream } from '@langchain/react'
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton
} from '../components/ai-elements/conversation'
import { Message, MessageContent, MessageResponse } from '../components/ai-elements/message'
import { ToolCard } from '../components/ToolCard'
import { IpcAgentAdapter } from '../lib/ipc-agent-adapter'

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
  const [stopped, setStopped] = useState('') // partial answer kept on screen after Stop

  function send(): void {
    if (!text.trim() || stream.isLoading) return
    stream.submit({ messages: [{ type: 'human', content: text }] })
    setText('')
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
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col overflow-hidden px-8 pb-6">
      <Conversation>
        <ConversationContent>
          {stream.messages.length === 0 && (
            <ConversationEmptyState
              title="Start a conversation"
              description="Forge Agent keeps the whole thread in context."
            />
          )}
          {stream.messages.map((msg, i) => {
            if (HumanMessage.isInstance(msg)) {
              return (
                <Message key={msg.id ?? i} from="user">
                  <MessageContent>{msg.text}</MessageContent>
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
                      .map((call) => (
                        <ToolCard key={call.callId} call={call} />
                      ))}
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

      <form
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
        className="mt-3 flex gap-3 rounded-2xl border border-border bg-card p-3"
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Message Forge Agent…"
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
  )
}
