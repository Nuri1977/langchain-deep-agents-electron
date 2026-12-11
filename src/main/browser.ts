import { BrowserWindow, WebContentsView, ipcMain, session } from 'electron'
import { IPC, type BrowserBounds, type BrowserInfo } from '../shared/ipc'

// The agent's own browser: a WebContentsView inside the app window, with its own
// in-memory session, so it never sees the app's storage or the user's logins.
const PARTITION = 'forge-browser'
let view: WebContentsView | null = null
let place: BrowserBounds | null = null // where the window wants the panel

function info(): BrowserInfo {
  const page = view?.webContents
  return {
    url: page?.getURL() ?? '',
    title: page?.getTitle() ?? '',
    loading: page?.isLoading() ?? false
  }
}

// Put the view where the panel is, or hide it.
function show(): void {
  if (!view) return
  view.setVisible(place !== null)
  if (place) view.setBounds(place)
}

function notify(): void {
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send(IPC.browserChanged, info())
}

// Lock the session down once: no downloads, no permission prompts.
function hardenSession(): void {
  const browserSession = session.fromPartition(PARTITION)
  browserSession.on('will-download', (event) => event.preventDefault())
  browserSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
}

// Create the view the first time a tool needs it.
function page(): Electron.WebContents {
  if (view) return view.webContents
  hardenSession()
  view = new WebContentsView({
    webPreferences: { partition: PARTITION, sandbox: true, contextIsolation: true }
  })
  BrowserWindow.getAllWindows()[0]?.contentView.addChildView(view)
  show()
  const contents = view.webContents
  // A link that opens a new window loads here instead.
  contents.setWindowOpenHandler(({ url }) => {
    void contents.loadURL(url)
    return { action: 'deny' }
  })
  for (const event of ['did-start-loading', 'did-stop-loading', 'page-title-updated'] as const)
    contents.on(event as 'did-stop-loading', notify)
  return contents
}

// Wait until the page stops loading, but never longer than the timeout.
function settle(contents: Electron.WebContents, ms = 8000): Promise<void> {
  return new Promise((resolve) => {
    if (!contents.isLoading()) {
      setTimeout(resolve, 400)
      return
    }
    const timer = setTimeout(resolve, ms)
    contents.once('did-stop-loading', () => {
      clearTimeout(timer)
      setTimeout(resolve, 400)
    })
  })
}

export async function navigate(url: string): Promise<void> {
  if (!/^https?:\/\//.test(url)) throw new Error('Only http and https pages can be opened.')
  const contents = page()
  await contents.loadURL(url).catch(() => {}) // a slow subresource shouldn't fail the call
  await settle(contents)
}

// Runs inside the page: label what the agent can act on, and read the visible text.
const SNAPSHOT_SCRIPT = `(() => {
  const els = [...document.querySelectorAll('a[href], button, input, textarea, select, [role=button]')]
    .filter((el) => el.getBoundingClientRect().width > 0).slice(0, 80)
  const elements = els.map((el, i) => {
    el.setAttribute('data-forge-id', String(i + 1))
    const label = (el.innerText || el.value || el.placeholder || el.getAttribute('aria-label') || '').trim()
    return '[' + (i + 1) + '] ' + el.tagName.toLowerCase() + ' ' + label.replace(/\\s+/g, ' ').slice(0, 60)
  })
  return { text: document.body.innerText.slice(0, 6000), elements }
})()`

export async function snapshot(): Promise<string> {
  const contents = page()
  if (!contents.getURL()) return 'The browser is empty. Navigate to a page first.'
  const { text, elements } = await contents.executeJavaScript(SNAPSHOT_SCRIPT)
  return `URL: ${contents.getURL()}\nTitle: ${contents.getTitle()}\n\nElements:\n${elements.join('\n')}\n\nText:\n${text}`
}

export type BrowserAction =
  | { action: 'click'; id: number }
  | { action: 'fill'; id: number; text: string }
  | { action: 'press'; key: string }
  | { action: 'scroll'; direction: 'up' | 'down' }
  | { action: 'back' }

export async function act(step: BrowserAction): Promise<string> {
  const contents = page()
  const target = 'id' in step ? `document.querySelector('[data-forge-id="${step.id}"]')` : ''
  if (step.action === 'click') {
    const ok = await contents.executeJavaScript(
      `(() => { const el = ${target}; if (!el) return false; el.click(); return true })()`
    )
    if (!ok) return `No element [${step.id}]. Take a new snapshot.`
  }
  if (step.action === 'fill') {
    const ok =
      await contents.executeJavaScript(`(() => { const el = ${target}; if (!el) return false;
      el.focus(); el.value = ${JSON.stringify(step.text)};
      el.dispatchEvent(new Event('input', { bubbles: true })); return true })()`)
    if (!ok) return `No element [${step.id}]. Take a new snapshot.`
  }
  if (step.action === 'press') {
    contents.sendInputEvent({ type: 'keyDown', keyCode: step.key })
    contents.sendInputEvent({ type: 'keyUp', keyCode: step.key })
  }
  if (step.action === 'scroll')
    await contents.executeJavaScript(
      `window.scrollBy(0, ${step.direction === 'down' ? 600 : -600})`
    )
  if (step.action === 'back') contents.navigationHistory.goBack()
  await settle(contents)
  return `Done. Now on ${contents.getURL()}. Take a new snapshot before using element IDs.`
}

// A JPEG of what the page shows, small enough to send to the model.
export async function screenshot(): Promise<string> {
  const image = await page().capturePage()
  return image.resize({ width: 1024 }).toJPEG(70).toString('base64')
}

export function registerBrowserHandlers(): void {
  ipcMain.handle(IPC.browserInfo, () => info())
  // The window tells us where the browser panel is, or null when it's hidden.
  ipcMain.on(IPC.browserBounds, (_event, bounds: BrowserBounds | null) => {
    place = bounds
    show()
  })
}
