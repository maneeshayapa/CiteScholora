import { createLibraryStore } from './database/libraryStore'
import type { DataStore } from './repositories'

export const dataStore: DataStore = createLibraryStore()
