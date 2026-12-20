import { createWorker, OEM, PSM, type Worker } from 'tesseract.js'
import workerUrl from 'tesseract.js/dist/worker.min.js?url'
import coreUrl from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url'
import englishUrl from '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url'
import type { PdfDocument } from './pdf'

type PdfPage = Awaited<ReturnType<PdfDocument['getPage']>>

export async function recognizePdfPage(page: PdfPage, worker: Worker, signal: AbortSignal) {
  signal.throwIfAborted()
  const original = page.getViewport({ scale: 1 })
  const viewport = page.getViewport({ scale: Math.min(3, 2600 / Math.max(original.width, original.height)) })
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(viewport.width)
  canvas.height = Math.ceil(viewport.height)
  const render = page.render({ canvas, viewport })
  const cancel = () => render.cancel()
  signal.addEventListener('abort', cancel, { once: true })
  try {
    await render.promise
    signal.throwIfAborted()
    const { data } = await worker.recognize(canvas)
    return data.text.trim()
  } finally {
    signal.removeEventListener('abort', cancel)
    canvas.width = canvas.height = 0
  }
}

export async function runOcr<T>(signal: AbortSignal, use: (worker: Worker) => Promise<T>): Promise<T> {
  signal.throwIfAborted()
  let worker: Worker | undefined
  let finished = false
  let rejectJob: (reason: unknown) => void = () => {}
  const interrupted = new Promise<never>((_, reject) => {
    rejectJob = reject
  })
  const cancel = () => rejectJob(signal.reason)
  signal.addEventListener('abort', cancel, { once: true })

  const recognize = async () => {
    const absolute = (url: string) => new URL(url, window.location.href).href
    worker = await createWorker('eng', OEM.LSTM_ONLY, {
      workerPath: absolute(workerUrl),
      corePath: absolute(coreUrl),
      langPath: new URL('.', absolute(englishUrl)).href,
      workerBlobURL: false,
      cacheMethod: 'none',
      errorHandler: rejectJob,
    })
    if (finished) {
      await worker.terminate()
      throw signal.reason ?? new Error('Text recognition stopped.')
    }
    await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO })
    return use(worker)
  }

  try {
    return await Promise.race([recognize(), interrupted])
  } finally {
    finished = true
    signal.removeEventListener('abort', cancel)
    await worker?.terminate()
  }
}
