import { useSyncExternalStore } from 'react'
import { checkPdf } from '../services/importPaper'
import { createId } from '../services/id'

export interface QueuedFile {
  id: string
  file: File
  title: string
  error: string | null
}

/** Files chosen but not yet added. Shared so other screens can hand files to Upload. */
let queue: QueuedFile[] = []
const listeners = new Set<() => void>()
const set = (next: QueuedFile[]) => {
  queue = next
  listeners.forEach((l) => l())
}

export const uploadQueue = {
  async add(files: File[]) {
    const items = await Promise.all(
      files.map(async (file) => ({
        id: createId('u'),
        file,
        title: file.name.replace(/\.pdf$/i, ''),
        error: await checkPdf(file),
      })),
    )
    set([...queue, ...items])
  },
  rename: (id: string, title: string) => set(queue.map((q) => (q.id === id ? { ...q, title } : q))),
  remove: (ids: string[]) => set(queue.filter((q) => !ids.includes(q.id))),
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export const useUploadQueue = () => useSyncExternalStore(subscribe, () => queue)
