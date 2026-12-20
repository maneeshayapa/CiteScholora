import { useSyncExternalStore } from 'react'

/** Search text shared by the top bar and the library screen. */
let query = ''
const listeners = new Set<() => void>()

export function setLibraryQuery(next: string) {
  query = next
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const useLibraryQuery = () => useSyncExternalStore(subscribe, () => query)
