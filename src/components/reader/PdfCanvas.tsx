import { useEffect, useRef, useState } from 'react'
import type { PdfDocument, PdfTextLayer } from '../../services/pdf'
import type { Annotation } from '../../types/domain'
import { swatchOf } from './highlightColors'

export function PdfCanvas({
  document: pdf,
  page,
  width,
  annotations,
  onMeasure,
}: {
  document: PdfDocument
  page: number
  width: number
  annotations: Annotation[]
  onMeasure: (page: number, ratio: number) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    let task: { cancel: () => void; promise: Promise<void> } | undefined
    let textLayer: InstanceType<typeof PdfTextLayer> | undefined
    const container = text.current
    setFailed(false)
    void (async () => {
      try {
        const [source, { PdfTextLayer }] = await Promise.all([
          pdf.getPage(page),
          import('../../services/pdf'),
        ])
        const target = canvas.current
        if (cancelled || !target || !container) return
        const ratio = Math.min(window.devicePixelRatio || 1, 2)
        const original = source.getViewport({ scale: 1 })
        const viewport = source.getViewport({ scale: width / original.width })
        onMeasure(page, original.width / original.height)
        target.width = Math.ceil(viewport.width * ratio)
        target.height = Math.ceil(viewport.height * ratio)
        target.style.height = `${viewport.height}px`
        task = source.render({ canvas: target, viewport, transform: [ratio, 0, 0, ratio, 0, 0] })
        container.style.setProperty('--total-scale-factor', String(viewport.scale * viewport.userUnit))
        textLayer = new PdfTextLayer({ textContentSource: source.streamTextContent(), container, viewport })
        // Preserve page rendering if the PDF has a malformed text layer.
        void textLayer.render().catch(() => {})
        await task.promise
      } catch (error) {
        if (!cancelled && (error as Error).name !== 'RenderingCancelledException') setFailed(true)
      }
    })()
    return () => {
      cancelled = true
      task?.cancel()
      textLayer?.cancel()
      container?.replaceChildren()
    }
  }, [pdf, page, width, onMeasure])

  return (
    <div className="absolute inset-0">
      {failed && (
        <p role="alert" className="p-8 text-center">
          Page {page} could not be displayed.
        </p>
      )}
      <div className="pdf-page relative" data-rendered-page={page} hidden={failed}>
        <canvas ref={canvas} className="pdf-canvas" aria-label={`Page ${page}`} />
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          {annotations.flatMap(
            ({ id, color, rectangles }) =>
              rectangles?.map((rect, index) => (
                <span
                  key={`${id}-${index}`}
                  className="absolute opacity-40"
                  style={{
                    left: `${rect.x * 100}%`,
                    top: `${rect.y * 100}%`,
                    width: `${rect.width * 100}%`,
                    height: `${rect.height * 100}%`,
                    background: swatchOf(color),
                  }}
                />
              )) ?? [],
          )}
        </div>
        <div ref={text} className="pdf-text-layer" />
      </div>
    </div>
  )
}
