import type { Id, Paper } from '../types/domain'
import { dataStore } from './index'
import type { Passage } from './researchEvidence'

const pageCache = new Map<Id, Passage[]>()

export async function visitPaperEvidence(
  paper: Paper,
  visit: (page: Passage) => void,
  signal?: AbortSignal,
  onProgress?: (status: string) => void,
) {
  signal?.throwIfAborted()
  const cached = pageCache.get(paper.id)
  if (cached) {
    for (const page of cached) visit(page)
    pageCache.delete(paper.id)
    pageCache.set(paper.id, cached)
    return
  }

  const file = await dataStore.files.get(paper.id)
  if (!file) throw new Error(`The PDF for “${paper.title}” is unavailable.`)
  const { readPdfText, PdfOcrError } = await import('./pdf')
  const extracted: Passage[] = []
  let size = 0
  onProgress?.(`Reading “${paper.title}”…`)
  try {
    for await (const page of readPdfText(file, signal, {
      get: (number) => dataStore.ocr.get(paper.id, number),
      save: (number, text) => dataStore.ocr.save(paper.id, number, text),
      progress: (number, count) => onProgress?.(`Recognizing scanned page ${number} of ${count}…`),
    })) {
      const passage = { paperId: paper.id, ...page }
      visit(passage)
      size += passage.text.length
      if (size <= 1_200_000) extracted.push(passage)
    }
  } catch (error) {
    signal?.throwIfAborted()
    throw new Error(
      error instanceof PdfOcrError
        ? `Scanned pages in “${paper.title}” could not be recognized.`
        : `The PDF for “${paper.title}” could not be read.`,
      { cause: error },
    )
  }
  if (size <= 1_200_000) {
    pageCache.set(paper.id, extracted)
    if (pageCache.size > 4) pageCache.delete(pageCache.keys().next().value!)
  }
}
