import { ipcMain } from 'electron'
import { readFile, stat } from 'node:fs/promises'
import { basename, extname } from 'node:path'
import { IPC, type Attachment } from '../shared/ipc'

// The file types we send to the model. Gemini reads all of them.
const MIME_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf'
}
// The same limit deep agents uses for binary files in read_file.
const MAX_BYTES = 10 * 1024 * 1024

// Read a dropped file from disk. The window only has the path, never the bytes.
export async function readAttachment(path: string): Promise<Attachment> {
  const mimeType = MIME_TYPES[extname(path).toLowerCase()]
  if (!mimeType) throw new Error(`Only images and PDFs can be attached: ${basename(path)}`)
  const { size } = await stat(path)
  if (size > MAX_BYTES) throw new Error(`${basename(path)} is over the 10 MB limit`)
  const data = (await readFile(path)).toString('base64')
  return { name: basename(path), mimeType, data, size }
}

export function registerAttachmentHandlers(): void {
  ipcMain.handle(IPC.attachmentRead, (_event, path: string) => readAttachment(path))
}
