/**
 * Domain model. Shapes are flat and id-based so they map directly onto SQLite
 * tables (see docs/schema.sql).
 */
export type Id = string

export type CollectionColor = 'indigo' | 'teal' | 'rose' | 'amber' | 'sky'

export interface Collection {
  id: Id
  name: string
  color: CollectionColor
}

export type ReadingStatus = 'unread' | 'reading' | 'read'

export type PublicationType = 'journal' | 'conference' | 'preprint' | 'thesis' | 'unknown'

export interface Author {
  family: string
  given: string
}

export interface Paper {
  id: Id
  title: string
  authors: Author[]
  year: number | null
  venue: string
  type: PublicationType
  volume?: string
  issue?: string
  pages?: string
  doi?: string
  abstract: string
  keywords: string[]
  methods: string[]
  sampleSize?: string
  collectionId: Id | null
  status: ReadingStatus
  favourite: boolean
  pageCount: number | null
  currentPage: number
  addedAt: string
  openedAt: string | null
  source: { kind: 'sample' } | { kind: 'online' } | { kind: 'imported'; fileName: string; sizeBytes: number }
}

export type NewPaper = Omit<Paper, 'id'>

export type HighlightColor = 'yellow' | 'teal' | 'rose'

/** A rectangle in fractions of the rendered PDF page width and height. */
export interface PageRectangle {
  x: number
  y: number
  width: number
  height: number
}

export interface Annotation {
  id: Id
  paperId: Id
  page: number
  /** Highlighted passage. Empty for a free-standing note. */
  quote: string
  note: string
  color: HighlightColor
  rectangles?: PageRectangle[]
  createdAt: string
}

export interface SourceReference {
  paperId: Id
  page: number
  quote?: string
  ocr?: boolean
}

export interface ChatMessage {
  id: Id
  role: 'user' | 'assistant' | 'notice'
  text: string
  sources: SourceReference[]
  createdAt: string
}

export interface Conversation {
  id: Id
  title: string
  paperIds: Id[]
  messages: ChatMessage[]
  updatedAt: string
}

export interface ActivityDay {
  date: string
  pagesRead: number
}

export type CitationStyle = 'apa' | 'mla' | 'chicago' | 'ieee' | 'bibtex'

export type ThemePreference = 'light' | 'dark' | 'system'

export interface Preferences {
  theme: ThemePreference
  citationStyle: CitationStyle
  displayName: string
  onboarded: boolean
}
