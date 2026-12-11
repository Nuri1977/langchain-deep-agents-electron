import { app, BrowserWindow, ipcMain } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import { extname, join, relative, sep } from 'node:path'
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters'
import { IPC, type IndexStatus } from '../shared/ipc'
import { GeminiEmbeddings } from './agent/embeddings'
import { loadSettings } from './settings'

// One piece of a document, with its vector.
interface Chunk {
  source: string // the path the agent uses, like /workspace/docs/travel.md
  text: string
  vector: number[]
}

const TEXT_FILES = new Set(['.md', '.txt'])
const embeddings = new GeminiEmbeddings()
const indexFile = (): string => join(app.getPath('userData'), 'index.json')

// The index is a list of chunks, saved to disk so it survives a restart.
let chunks: Chunk[] = loadIndex()
let status: IndexStatus = {
  files: new Set(chunks.map((c) => c.source)).size,
  chunks: chunks.length,
  indexing: false,
  error: null
}

function loadIndex(): Chunk[] {
  try {
    return JSON.parse(readFileSync(indexFile(), 'utf8'))
  } catch {
    return []
  }
}

function update(next: Partial<IndexStatus>): void {
  status = { ...status, ...next }
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send(IPC.indexChanged, status)
}

// Every Markdown and text file in the workspace, skipping hidden files and symbolic
// links: a link can point at a protected file under a harmless name.
async function textFiles(dir: string): Promise<string[]> {
  const found: string[] = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue
    if (entry.isSymbolicLink()) continue
    const full = join(dir, entry.name)
    if (entry.isDirectory()) found.push(...(await textFiles(full)))
    else if (TEXT_FILES.has(extname(entry.name))) found.push(full)
  }
  return found
}

// The protected paths from Lesson 10, as regular expressions: ** spans folders, * doesn't.
// The indexer reads the disk directly, so it must respect them itself.
function protectedMatchers(): RegExp[] {
  return loadSettings().permissions.protected.map((pattern) => {
    const body = pattern
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*\*/g, '\u0000')
      .replace(/\*/g, '[^/]*')
      .replace(/\u0000/g, '.*')
    return new RegExp(`^${body}$`)
  })
}

// Load, split, embed, store: the four indexing steps from the docs.
export async function indexWorkspace(): Promise<IndexStatus> {
  const { workspace } = loadSettings()
  if (!workspace) {
    update({ error: 'Choose a workspace folder first.' })
    return status
  }
  update({ indexing: true, error: null })
  try {
    const splitter = new RecursiveCharacterTextSplitter({ chunkSize: 800, chunkOverlap: 100 })
    const pieces: { source: string; text: string }[] = []
    const blocked = protectedMatchers()
    const files = (await textFiles(workspace)).filter((file) => {
      const source = '/workspace/' + relative(workspace, file).split(sep).join('/')
      return !blocked.some((rule) => rule.test(source))
    })
    for (const file of files) {
      const source = '/workspace/' + relative(workspace, file).split(sep).join('/')
      for (const text of await splitter.splitText(await readFile(file, 'utf8')))
        pieces.push({ source, text })
    }
    const vectors = await embeddings.embedDocuments(pieces.map((p) => p.text))
    chunks = pieces.map((p, i) => ({ ...p, vector: vectors[i] }))
    writeFileSync(indexFile(), JSON.stringify(chunks))
    update({ files: files.length, chunks: chunks.length, indexing: false })
  } catch (err) {
    update({ indexing: false, error: err instanceof Error ? err.message : String(err) })
  }
  return status
}

function cosine(a: number[], b: number[]): number {
  let dot = 0,
    na = 0,
    nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb))
}

// Similarity search: embed the question, and keep the closest chunks.
export async function searchIndex(query: string, k = 4): Promise<Chunk[]> {
  if (chunks.length === 0) return []
  const q = await embeddings.embedQuery(query)
  return chunks
    .map((chunk) => ({ chunk, score: cosine(q, chunk.vector) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((r) => r.chunk)
}

export function registerRetrievalHandlers(): void {
  ipcMain.handle(IPC.indexStatus, () => status)
  ipcMain.handle(IPC.indexRun, () => indexWorkspace())
}
