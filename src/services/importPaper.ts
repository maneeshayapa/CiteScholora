import type { Id, NewPaper } from '../types/domain'

export const MAX_FILE_BYTES = 50 * 1024 * 1024

export async function checkPdf(file: File): Promise<string | null> {
  if (!/\.pdf$/i.test(file.name)) return 'Only PDF files can be added.'
  if (file.size > MAX_FILE_BYTES) return 'This file is larger than 50 MB.'
  const head = await file.slice(0, 5).text()
  return head === '%PDF-' ? null : 'This file is not a readable PDF.'
}

/** Only facts known from the file itself. Metadata extraction is future work. */
export function paperFromFile(file: File, title: string, collectionId: Id | null): NewPaper {
  return {
    title: title.trim() || file.name.replace(/\.pdf$/i, ''),
    authors: [],
    year: null,
    venue: '',
    type: 'unknown',
    abstract: '',
    keywords: [],
    methods: [],
    collectionId,
    status: 'unread',
    favourite: false,
    pageCount: null,
    currentPage: 1,
    addedAt: new Date().toISOString(),
    openedAt: null,
    source: { kind: 'imported', fileName: file.name, sizeBytes: file.size },
  }
}
