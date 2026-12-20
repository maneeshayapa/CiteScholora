import type { ActivityDay, Annotation, Collection, Conversation, Paper } from '../../types/domain'
import { createId } from '../id'
import type { DataStore } from '../repositories'
import { strToU8, unzipSync, zipSync } from 'fflate'

interface State {
  papers: Paper[]
  collections: Collection[]
  annotations: Annotation[]
  conversations: Conversation[]
  activity: ActivityDay[]
  pageVisits?: Record<string, string[]>
}

const emptyLibrary = (): State => ({
  papers: [],
  collections: [],
  annotations: [],
  conversations: [],
  activity: [],
})

function removeDemoRecords(state: State): State {
  const demoPapers = new Set(state.papers.filter((p) => p.source.kind === 'sample').map((p) => p.id))
  const demoCollections = new Set(['col-learning', 'col-climate', 'col-health', 'col-methods'])
  const demoChats = new Set(['c-1', 'c-2', 'c-3'])
  return {
    papers: state.papers
      .filter((p) => !demoPapers.has(p.id))
      .map((p) => (p.collectionId && demoCollections.has(p.collectionId) ? { ...p, collectionId: null } : p)),
    collections: state.collections.filter((c) => !demoCollections.has(c.id)),
    annotations: state.annotations.filter((a) => !demoPapers.has(a.paperId)),
    conversations: state.conversations.flatMap((chat) => {
      const demo = demoChats.has(chat.id)
      const messages = demo ? chat.messages.filter((m) => m.id !== `${chat.id}-q`) : chat.messages
      if (demo && !messages.length) return []
      return [
        {
          ...chat,
          title: demo
            ? (messages.find((m) => m.role === 'user')?.text.slice(0, 90) ?? chat.title)
            : chat.title,
          paperIds: chat.paperIds.filter((id) => !demoPapers.has(id)),
          messages,
        },
      ]
    }),
    // Prior releases only recorded fabricated reading activity.
    activity: [],
  }
}

export function createLibraryStore(): DataStore {
  let connection: Promise<IDBDatabase> | undefined
  const listeners = new Set<() => void>()
  const notify = () => listeners.forEach((listener) => listener())
  const channel =
    typeof window !== 'undefined' && typeof BroadcastChannel === 'function'
      ? new BroadcastChannel('citescholora-library')
      : null
  channel?.addEventListener('message', notify)

  const database = () => {
    connection ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('citescholora-library', 3)
      request.onupgradeneeded = ({ oldVersion }) => {
        if (oldVersion === 0) {
          request.result.createObjectStore('state').put(emptyLibrary(), 'library')
          request.result.createObjectStore('files')
        }
        if (oldVersion < 2) request.result.createObjectStore('ocr')
        if (oldVersion > 0) {
          const store = request.transaction!.objectStore('state')
          const previous = store.get('library')
          previous.onsuccess = () => store.put(removeDemoRecords(previous.result), 'library')
        }
      }
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const db = request.result
        db.onversionchange = () => {
          db.close()
          connection = undefined
        }
        resolve(db)
      }
    }).catch((error) => {
      connection = undefined
      throw error
    })
    return connection
  }

  const read = async <T>(store: string, key: IDBValidKey): Promise<T> => {
    const db = await database()
    return new Promise((resolve, reject) => {
      const request = db.transaction(store).objectStore(store).get(key)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }
  const list = async <K extends keyof State>(key: K) => (await read<State>('state', 'library'))[key]

  const commit = async (change: (state: State, transaction: IDBTransaction) => Partial<State> | void) => {
    const db = await database()
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(['state', 'files', 'ocr'], 'readwrite')
      const state = transaction.objectStore('state')
      const request = state.get('library')
      transaction.oncomplete = () => resolve()
      transaction.onabort = () => reject(transaction.error)
      request.onsuccess = () => {
        try {
          const current: State = request.result
          const patch = change(current, transaction)
          if (patch) state.put({ ...current, ...patch }, 'library')
        } catch (error) {
          transaction.abort()
          reject(error)
        }
      }
    })
    notify()
    channel?.postMessage('changed')
  }

  return {
    papers: {
      list: () => list('papers'),
      add: async (input, file) => {
        let paper: Paper = { ...input, id: createId('p') }
        await commit((state, transaction) => {
          const doi = input.doi?.toLowerCase()
          const existing = doi && state.papers.find((candidate) => candidate.doi?.toLowerCase() === doi)
          if (existing) {
            paper = existing
            return
          }
          if (input.source.kind === 'imported' && !file) throw new Error('The PDF file is missing.')
          if (file) transaction.objectStore('files').put(file, paper.id)
          return { papers: [paper, ...state.papers] }
        })
        return paper
      },
      attachPdf: (id, file) =>
        commit((state, transaction) => {
          const paper = state.papers.find((candidate) => candidate.id === id)
          if (!paper || paper.source.kind !== 'online')
            throw new Error('This record no longer accepts a PDF.')
          transaction.objectStore('files').put(file, id)
          return {
            papers: state.papers.map((candidate) =>
              candidate.id === id
                ? { ...candidate, source: { kind: 'imported', fileName: file.name, sizeBytes: file.size } }
                : candidate,
            ),
          }
        }),
      update: (id, patch) =>
        commit((state) => ({ papers: state.papers.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
      remove: (id) =>
        commit((state, transaction) => {
          transaction.objectStore('files').delete(id)
          transaction.objectStore('ocr').delete(IDBKeyRange.bound([id], [id, []], false, true))
          return {
            papers: state.papers.filter((p) => p.id !== id),
            annotations: state.annotations.filter((a) => a.paperId !== id),
          }
        }),
    },
    collections: { list: () => list('collections') },
    annotations: {
      list: () => list('annotations'),
      add: async (input) => {
        const annotation: Annotation = { ...input, id: createId('a'), createdAt: new Date().toISOString() }
        await commit((state) => {
          if (!state.papers.some((paper) => paper.id === annotation.paperId))
            throw new Error('This paper is no longer in the library.')
          return { annotations: [annotation, ...state.annotations] }
        })
        return annotation
      },
      remove: (id) => commit((state) => ({ annotations: state.annotations.filter((a) => a.id !== id) })),
    },
    conversations: {
      list: () => list('conversations'),
      save: (conversation) =>
        commit((state) => ({
          conversations: [conversation, ...state.conversations.filter((c) => c.id !== conversation.id)],
        })),
      replaceNotice: (conversationId, noticeId, reply) =>
        commit((state) => ({
          conversations: state.conversations.map((chat) =>
            chat.id === conversationId
              ? {
                  ...chat,
                  messages: chat.messages.map((message) =>
                    message.id === noticeId && message.role === 'notice' ? reply : message,
                  ),
                }
              : chat,
          ),
        })),
      remove: (id) => commit((state) => ({ conversations: state.conversations.filter((c) => c.id !== id) })),
    },
    activity: {
      list: () => list('activity'),
      visit: (paperId, page) =>
        commit((state) => {
          if (!state.papers.some((paper) => paper.id === paperId)) return
          const now = new Date()
          const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
          const visited = state.pageVisits?.[date] ?? []
          const key = `${paperId}:${page}`
          if (visited.includes(key)) return
          const activity = [
            ...state.activity.filter((day) => day.date !== date),
            { date, pagesRead: visited.length + 1 },
          ]
            .sort((a, b) => a.date.localeCompare(b.date))
            .slice(-180)
          const recent = Object.fromEntries(
            Object.entries(state.pageVisits ?? {}).filter(([day]) => day >= activity[0].date),
          )
          return { activity, pageVisits: { ...recent, [date]: [...visited, key] } }
        }),
    },
    files: {
      get: async (id) => (await read<Blob | undefined>('files', id)) ?? null,
    },
    ocr: {
      get: (id, page) => read<string | undefined>('ocr', [id, page]),
      save: (id, page, text) =>
        commit((state, transaction) => {
          if (state.papers.some((paper) => paper.id === id))
            transaction.objectStore('ocr').put(text, [id, page])
        }),
    },
    clear: () =>
      commit((_, transaction) => {
        transaction.objectStore('files').clear()
        transaction.objectStore('ocr').clear()
        return { ...emptyLibrary(), pageVisits: {} }
      }),
    exportBackup: async () => {
      const db = await database()
      const { state, files, ocrKeys, ocrValues } = await new Promise<{
        state: State
        files: [IDBValidKey, Blob][]
        ocrKeys: IDBValidKey[]
        ocrValues: string[]
      }>((resolve, reject) => {
        const tx = db.transaction(['state', 'files', 'ocr'], 'readonly')
        const stateRequest = tx.objectStore('state').get('library')
        const fileKeys = tx.objectStore('files').getAllKeys()
        const fileValues = tx.objectStore('files').getAll()
        const ocrKeys = tx.objectStore('ocr').getAllKeys()
        const ocrValues = tx.objectStore('ocr').getAll()
        tx.oncomplete = () =>
          resolve({
            state: stateRequest.result,
            files: fileKeys.result.map((key, index) => [key, fileValues.result[index]]),
            ocrKeys: ocrKeys.result,
            ocrValues: ocrValues.result,
          })
        tx.onabort = () => reject(tx.error ?? new Error('Could not read the library for backup.'))
      })
      const archive: Record<string, Uint8Array> = {
        'backup.json': strToU8(
          JSON.stringify({ version: 1, state, ocr: ocrKeys.map((key, i) => ({ key, text: ocrValues[i] })) }),
        ),
      }
      await Promise.all(
        files.map(async ([key, file]) => {
          archive[`pdf/${String(key)}.pdf`] = new Uint8Array(await file.arrayBuffer())
        }),
      )
      return new Blob([zipSync(archive, { level: 0 }).slice().buffer as ArrayBuffer], {
        type: 'application/zip',
      })
    },
    importBackup: async (file) => {
      const archive = unzipSync(new Uint8Array(await file.arrayBuffer()))
      const manifestBytes = archive['backup.json']
      if (!manifestBytes) throw new Error('This backup does not contain a CiteScholora library.')
      let backup: { version?: number; state?: State; ocr?: { key: IDBValidKey; text: string }[] }
      try {
        backup = JSON.parse(new TextDecoder().decode(manifestBytes))
      } catch {
        throw new Error('The backup file is damaged or unreadable.')
      }
      const state = backup.state
      if (
        backup.version !== 1 ||
        !state ||
        !Array.isArray(state.papers) ||
        !Array.isArray(state.collections) ||
        !Array.isArray(state.annotations) ||
        !Array.isArray(state.conversations) ||
        !Array.isArray(state.activity)
      ) {
        throw new Error('This backup format is not supported.')
      }
      const paths = new Set(Object.keys(archive))
      if (
        state.papers.some((paper) => paper.source?.kind === 'imported' && !paths.has(`pdf/${paper.id}.pdf`))
      ) {
        throw new Error('The backup is missing a PDF file. The current library has not been changed.')
      }
      const db = await database()
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(['state', 'files', 'ocr'], 'readwrite')
        const stateStore = tx.objectStore('state')
        const filesStore = tx.objectStore('files')
        const ocrStore = tx.objectStore('ocr')
        stateStore.put(state, 'library')
        filesStore.clear()
        ocrStore.clear()
        for (const [path, bytes] of Object.entries(archive)) {
          if (path.startsWith('pdf/') && path.endsWith('.pdf')) {
            const id = path.slice(4, -4)
            if (state.papers.some((paper) => paper.id === id))
              filesStore.put(new Blob([bytes.slice().buffer as ArrayBuffer], { type: 'application/pdf' }), id)
          }
        }
        for (const entry of backup.ocr ?? []) {
          if (Array.isArray(entry.key) && typeof entry.text === 'string') ocrStore.put(entry.text, entry.key)
        }
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject(tx.error ?? new Error('Could not restore backup.'))
      })
      notify()
      channel?.postMessage('changed')
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}
