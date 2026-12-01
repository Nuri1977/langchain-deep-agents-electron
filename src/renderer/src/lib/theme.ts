import { flavors } from '@catppuccin/palette'
import type { ResolvedTheme } from '../../../shared/ipc'

// Map Catppuccin Mocha (dark) or Latte (light) onto our design tokens.
export function applyTheme(theme: ResolvedTheme): void {
  const c = flavors[theme].colors
  const tokens: Record<string, string> = {
    '--background': c.base.hex,
    '--foreground': c.text.hex,
    '--card': c.mantle.hex,
    '--card-foreground': c.text.hex,
    '--muted': c.surface0.hex,
    '--muted-foreground': c.subtext0.hex,
    '--border': c.surface1.hex,
    '--primary': c.mauve.hex,
    '--primary-foreground': c.crust.hex,
    '--ring': c.mauve.hex,
    '--success': c.green.hex,
    // Extra tokens the AI Elements components use.
    '--secondary': c.surface0.hex,
    '--secondary-foreground': c.text.hex,
    '--accent': c.surface1.hex,
    '--accent-foreground': c.text.hex,
    '--input': c.surface1.hex,
    '--destructive': c.red.hex
  }
  const root = document.documentElement
  for (const [name, value] of Object.entries(tokens)) root.style.setProperty(name, value)
  root.dataset.theme = theme
  root.classList.toggle('dark', flavors[theme].dark)
}
