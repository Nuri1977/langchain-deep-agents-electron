import { app, session, shell } from 'electron'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

// Lesson 30: the app's window shows our own pages and nothing else.
export function hardenSessions(): void {
  // No camera, microphone, location or notifications prompt on the agent's say-so:
  // the app asks for nothing, so every request is refused.
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) =>
    callback(false)
  )
  session.defaultSession.setPermissionCheckHandler(() => false)

  // Only real windows. The agent's browser panel is a WebContentsView with its own
  // session, and it has to be free to follow links from page to page.
  app.on('browser-window-created', (_event, window) => {
    const renderer = pathToFileURL(join(__dirname, '../renderer/')).href
    const devServer = process.env.ELECTRON_RENDERER_URL
    // A link that tries to replace the app's page opens in the real browser instead.
    window.webContents.on('will-navigate', (event, url) => {
      if (url.startsWith(renderer) || (devServer && url.startsWith(devServer))) return
      event.preventDefault()
      if (url.startsWith('https://')) void shell.openExternal(url)
    })
  })

  // No <webview> tags anywhere: we create our own views.
  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-attach-webview', (event) => event.preventDefault())
  })
}
