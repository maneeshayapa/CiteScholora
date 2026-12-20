import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { dataStore } from '../services'
import type { ActivityDay, Annotation, Collection, Conversation, Paper } from '../types/domain'

export interface LibraryData {
  loading: boolean
  error?: string
  papers: Paper[]
  collections: Collection[]
  annotations: Annotation[]
  conversations: Conversation[]
  activity: ActivityDay[]
}

const empty: LibraryData = {
  loading: true,
  papers: [],
  collections: [],
  annotations: [],
  conversations: [],
  activity: [],
}
const DataContext = createContext<LibraryData>(empty)

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<LibraryData>(empty)

  useEffect(() => {
    let active = true
    let request = 0
    const refresh = async () => {
      const current = ++request
      try {
        const [papers, collections, annotations, conversations, activity] = await Promise.all([
          dataStore.papers.list(),
          dataStore.collections.list(),
          dataStore.annotations.list(),
          dataStore.conversations.list(),
          dataStore.activity.list(),
        ])
        if (active && current === request)
          setData({ loading: false, papers, collections, annotations, conversations, activity })
      } catch {
        if (active && current === request)
          setData((previous) => ({
            ...previous,
            loading: false,
            error:
              'The local library could not be opened. Check that storage is available and reload the app.',
          }))
      }
    }
    void refresh()
    const unsubscribe = dataStore.subscribe(() => void refresh())
    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  return <DataContext.Provider value={data}>{children}</DataContext.Provider>
}

export const useData = () => useContext(DataContext)
