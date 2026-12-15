import { app, session, shell } from 'electron'

// Lesson 30: the window shows our own pages and nothing else.
export function hardenSessions(): void {
  // No camera, microphone, location or notifications prompt on the agent's say-so:
  // the app asks for nothing, so every request is refused.
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) =>
    callback(false)
  )
  session.defaultSession.setPermissionCheckHandler(() => false)

  app.on('web-contents-created', (_event, contents) => {
    // A link that tries to replace the app's page opens in the real browser instead.
    contents.on('will-navigate', (event, url) => {
      const own =
        url.startsWith('file://') || url.startsWith(process.env.ELECTRON_RENDERER_URL ?? '\0')
      if (contents.getType() === 'window' && !own) {
        event.preventDefault()
        if (url.startsWith('https://')) void shell.openExternal(url)
      }
    })
    // No <webview> tags: the browser panel is a WebContentsView we create ourselves.
    contents.on('will-attach-webview', (event) => event.preventDefault())
  })
}
