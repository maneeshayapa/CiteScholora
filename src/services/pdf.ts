import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

// The legacy build supports the older WebViews found on many Android devices.
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

export type PdfDocument = Awaited<ReturnType<typeof pdfjs.getDocument>['promise']>
export const PdfTextLayer = pdfjs.TextLayer

export async function openPdf(file: Blob) {
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  try {
    return { document: await task.promise, close: () => task.destroy() }
  } catch (error) {
    await task.destroy().catch(() => {})
    throw error
  }
}

export interface PdfOcr {
  get(page: number): Promise<string | undefined>
  save(page: number, text: string): Promise<void>
  progress(page: number, pageCount: number): void
}

export class PdfOcrError extends Error {}

export async function* readPdfText(file: Blob, signal?: AbortSignal, ocr?: PdfOcr) {
  signal?.throwIfAborted()
  const { document, close } = await openPdf(file)
  // Stop PDF.js work promptly if the user cancels during text extraction.
  let closing: Promise<void> | undefined
  const stop = () => {
    closing ??= close().catch(() => {})
  }
  signal?.addEventListener('abort', stop, { once: true })
  try {
    const scanned: number[] = []
    for (let page = 1; page <= document.numPages; page++) {
      signal?.throwIfAborted()
      const pdfPage = await document.getPage(page)
      const { items } = await pdfPage.getTextContent()
      signal?.throwIfAborted()
      const text = items
        .flatMap((item) => ('str' in item ? [`${item.str}${item.hasEOL ? '\n' : ' '}`] : []))
        .join('')
        .trim()
      if (text) {
        yield { page, text }
      } else if (ocr) {
        const recognized = await ocr.get(page)
        if (recognized === undefined) scanned.push(page)
        else if (recognized) yield { page, text: recognized, ocr: true }
      }
    }
    if (ocr && scanned.length) {
      try {
        const { runOcr, recognizePdfPage } = await import('./ocr')
        const ocrSignal = signal ?? new AbortController().signal
        ocr.progress(1, scanned.length)
        const pages = await runOcr(ocrSignal, async (worker) => {
          const recognized = []
          for (const [index, page] of scanned.entries()) {
            ocrSignal.throwIfAborted()
            ocr.progress(index + 1, scanned.length)
            const pdfPage = await document.getPage(page)
            const text = await recognizePdfPage(pdfPage, worker, ocrSignal)
            ocrSignal.throwIfAborted()
            await ocr.save(page, text).catch(() => {})
            if (text) recognized.push({ page, text, ocr: true })
          }
          return recognized
        })
        yield* pages
      } catch (error) {
        signal?.throwIfAborted()
        throw new PdfOcrError('Text recognition failed.', { cause: error })
      }
    }
  } finally {
    signal?.removeEventListener('abort', stop)
    stop()
    await closing
  }
}
