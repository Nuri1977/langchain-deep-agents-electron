import type { FilesystemPermission } from 'deepagents'
import type { PermissionSettings } from '../../shared/ipc'

// Turn the user's settings into rules. Rules are checked in order, and the first match wins.
// A path that no rule matches is allowed.
export function buildPermissions(settings: PermissionSettings): FilesystemPermission[] {
  const rules: FilesystemPermission[] = []
  // Protected paths come first, so no later rule can allow them.
  if (settings.protected.length > 0) {
    rules.push({ operations: ['read', 'write'], paths: settings.protected, mode: 'deny' })
  }
  if (settings.readOnly) {
    rules.push({ operations: ['write'], paths: ['/workspace/**'], mode: 'deny' })
  }
  return rules
}

// The backend refuses bad paths when the agent is built, which would break every chat.
// So the settings screen checks them first.
export function isValidPattern(pattern: string): boolean {
  return (
    pattern.startsWith('/') &&
    !pattern.includes('..') &&
    !pattern.includes('~') &&
    pattern.length > 1
  )
}
