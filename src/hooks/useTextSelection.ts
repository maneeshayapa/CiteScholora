import { useEffect, useRef, useState } from 'react'
import type { PageRectangle } from '../types/domain'

/** Text currently selected inside the referenced element. */
export function useTextSelection<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [selected, setSelected] = useState<{ page: number; text: string; rectangles?: PageRectangle[] }>()
  useEffect(() => {
    const read = () => {
      const selection = window.getSelection()
      const inside =
        selection?.anchorNode &&
        selection.focusNode &&
        ref.current?.contains(selection.anchorNode) &&
        ref.current.contains(selection.focusNode)
      const text = inside ? selection.toString().trim() : ''
      if (!text || !selection?.rangeCount) {
        setSelected(undefined)
        return
      }

      const pageOf = (node: Node | null) => node?.parentElement?.closest<HTMLElement>('[data-rendered-page]')
      const pdfPage = pageOf(selection.anchorNode)
      if (!pdfPage || pdfPage !== pageOf(selection.focusNode)) {
        setSelected(undefined)
        return
      }
      const bounds = pdfPage.getBoundingClientRect()
      const rectangles =
        bounds?.width && bounds.height
          ? [...selection.getRangeAt(0).getClientRects()].flatMap((rect) => {
              const left = Math.max(rect.left, bounds.left)
              const right = Math.min(rect.right, bounds.right)
              const top = Math.max(rect.top, bounds.top)
              const bottom = Math.min(rect.bottom, bounds.bottom)
              return right > left && bottom > top
                ? [
                    {
                      x: (left - bounds.left) / bounds.width,
                      y: (top - bounds.top) / bounds.height,
                      width: (right - left) / bounds.width,
                      height: (bottom - top) / bounds.height,
                    },
                  ]
                : []
            })
          : undefined
      setSelected({ page: Number(pdfPage.dataset.renderedPage), text, rectangles })
    }
    document.addEventListener('selectionchange', read)
    return () => document.removeEventListener('selectionchange', read)
  }, [])
  return { ref, selected }
}
