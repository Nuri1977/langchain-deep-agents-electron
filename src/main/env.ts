import { app } from 'electron'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

// Load API keys into the main process only. The renderer never sees them.
// Lesson 30: .env.local is for development. A packaged app gets its keys from the
// Keys screen (see keys.ts), encrypted by the operating system.
export function loadEnv(): void {
  if (app.isPackaged) return
  const file = join(app.getAppPath(), '.env.local')
  if (existsSync(file)) process.loadEnvFile(file)
}
