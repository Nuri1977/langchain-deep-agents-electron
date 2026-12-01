import type { BaseMessage } from '@langchain/core/messages'

// Messages can be a string or a list of parts (text, function calls, thought signatures…).
// We only show the text parts.
export function textOf(message: BaseMessage | undefined): string {
  if (!message) return ''
  if (typeof message.content === 'string') return message.content
  return message.content
    .map((part) => (part.type === 'text' && 'text' in part ? String(part.text) : ''))
    .join('')
}
