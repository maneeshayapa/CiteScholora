import type { Preferences } from '../types/domain'

const KEY = 'citescholora.preferences'

export const defaultPreferences: Preferences = {
  theme: 'system',
  citationStyle: 'apa',
  displayName: '',
  onboarded: false,
}

export const preferencesStorage = {
  load(): Preferences {
    try {
      return { ...defaultPreferences, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
    } catch {
      return defaultPreferences
    }
  },
  save(preferences: Preferences) {
    try {
      localStorage.setItem(KEY, JSON.stringify(preferences))
    } catch {
      /* Storage can be unavailable; preferences then last for the session. */
    }
  },
}
