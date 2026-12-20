import { useSyncExternalStore } from 'react'
import type { Id } from '../types/domain'

/** Papers chosen for comparison. `null` means the user has not chosen yet. */
let selected: Id[] | null = null
const listeners = new Set<() => void>()

export function setComparison(ids: Id[]) {
  selected = ids
  listeners.forEach((l) => l())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export const useComparison = () => useSyncExternalStore(subscribe, () => selected)
