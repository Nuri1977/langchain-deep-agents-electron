import { auth, defineIdentity } from 'managed-deepagents'

// Callers authenticate with a LangSmith API key, sent as x-api-key.
// The desktop app sends it from the main process; the window never has it.
export const identity = defineIdentity({
  auth: auth.langsmithApiKey()
})
