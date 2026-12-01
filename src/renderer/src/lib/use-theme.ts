import { useCallback, useEffect, useState } from 'react'
import type { ThemeSetting, ThemeState } from '../../../shared/ipc'
import { applyTheme } from './theme'

export function useTheme(): { state: ThemeState | null; setTheme: (s: ThemeSetting) => void } {
  const [state, setState] = useState<ThemeState | null>(null)

  useEffect(() => {
    window.forge.theme.get().then(setState)
    return window.forge.theme.onChange(setState)
  }, [])

  useEffect(() => {
    if (state) applyTheme(state.resolved)
  }, [state])

  const setTheme = useCallback((setting: ThemeSetting) => {
    window.forge.theme.set(setting).then(setState)
  }, [])

  return { state, setTheme }
}
