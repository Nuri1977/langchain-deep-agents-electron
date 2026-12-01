import { app } from 'electron'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

// Load API keys into the main process only. The renderer never sees them.
export function loadEnv(): void {
  const file = join(app.getAppPath(), '.env.local')
  if (existsSync(file)) process.loadEnvFile(file)
}
