import { useEffect, useState } from 'react'
import { dataStore } from '../services'
import type { PdfDocument } from '../services/pdf'
import type { Paper } from '../types/domain'

export type PdfState =
  { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; document: PdfDocument }

/** Loads the stored file for an imported paper. pdf.js is only fetched when needed. */
export function usePdfDocument(paper: Paper): PdfState {
  const id = paper.id
  const [state, setState] = useState<PdfState>({ status: 'loading' })

  useEffect(() => {
    let active = true
    let close: (() => void) | undefined
    setState({ status: 'loading' })
    void (async () => {
      try {
        const file = await dataStore.files.get(id)
        if (!file) throw new Error('missing')
        const { openPdf } = await import('../services/pdf')
        const opened = await openPdf(file)
        if (!active) return void opened.close().catch(() => {})
        close = () => void opened.close().catch(() => {})
        if (paper.pageCount !== opened.document.numPages)
          void dataStore.papers.update(id, { pageCount: opened.document.numPages }).catch(() => {})
        setState({ status: 'ready', document: opened.document })
      } catch {
        if (active)
          setState({
            status: 'error',
            message:
              'This PDF could not be opened. It may be damaged or password protected. Remove it and upload it again.',
          })
      }
    })()
    return () => {
      active = false
      close?.()
    }
  }, [id])

  return state
}
