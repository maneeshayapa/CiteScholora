import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { preferencesStorage } from '../services/preferences'
import type { Preferences } from '../types/domain'
import { useMediaQuery } from './useMediaQuery'

interface PreferencesValue {
  preferences: Preferences
  resolvedTheme: 'light' | 'dark'
  update: (patch: Partial<Preferences>) => void
}

const PreferencesContext = createContext<PreferencesValue | null>(null)

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(preferencesStorage.load)
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)')
  const resolvedTheme = preferences.theme === 'system' ? (systemDark ? 'dark' : 'light') : preferences.theme

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', resolvedTheme === 'dark' ? '#12162d' : '#f3f5fa')
  }, [resolvedTheme])
  useEffect(() => {
    preferencesStorage.save(preferences)
  }, [preferences])

  const update = (patch: Partial<Preferences>) => setPreferences((p) => ({ ...p, ...patch }))
  return (
    <PreferencesContext.Provider value={{ preferences, resolvedTheme, update }}>
      {children}
    </PreferencesContext.Provider>
  )
}

export function usePreferences() {
  const value = useContext(PreferencesContext)
  if (!value) throw new Error('usePreferences must be used inside PreferencesProvider')
  return value
}
