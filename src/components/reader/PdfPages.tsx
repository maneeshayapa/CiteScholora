import { useCallback, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react'
import type { PdfDocument } from '../../services/pdf'
import type { Annotation } from '../../types/domain'
import { PdfCanvas } from './PdfCanvas'

export function PdfPages({
  document,
  page,
  jump,
  width,
  annotations,
  selectionRef,
  onPage,
}: {
  document: PdfDocument
  page: number
  jump: { page: number } | null
  width: number
  annotations: Annotation[]
  selectionRef: Ref<HTMLDivElement>
  onPage: (page: number) => void
}) {
  const scroll = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const lastJump = useRef(jump)
  const activePage = useRef(page)
  const [nearby, setNearby] = useState(() => new Set([page]))
  const pages = useMemo(() => Array.from({ length: document.numPages }, (_, index) => index + 1), [document])
  const byPage = useMemo(() => {
    const groups = new Map<number, Annotation[]>()
    for (const annotation of annotations) {
      const group = groups.get(annotation.page)
      if (group) group.push(annotation)
      else groups.set(annotation.page, [annotation])
    }
    return groups
  }, [annotations])

  const measure = useCallback(
    (number: number, ratio: number) => {
      const element = list.current?.children[number - 1] as HTMLElement | undefined
      element?.style.setProperty('--pdf-page-ratio', String(ratio))
      if (number === document.numPages)
        scroll.current?.style.setProperty('--pdf-last-page-ratio', String(ratio))
    },
    [document.numPages],
  )

  useLayoutEffect(() => {
    if (!scroll.current || !list.current) return
    const observer = new IntersectionObserver(
      (entries) => {
        setNearby((current) => {
          const next = new Set(current)
          for (const entry of entries) {
            const number = Number((entry.target as HTMLElement).dataset.pdfPage)
            if (entry.isIntersecting) next.add(number)
            else next.delete(number)
          }
          return next
        })
      },
      { root: scroll.current, rootMargin: '500px 0px' },
    )
    for (const element of list.current.children) observer.observe(element)
    return () => observer.disconnect()
  }, [pages])

  useLayoutEffect(() => {
    const next = jump && jump !== lastJump.current ? jump.page : activePage.current
    lastJump.current = jump
    const element = list.current?.children[next - 1] as HTMLElement | undefined
    if (element && scroll.current) {
      activePage.current = next
      scroll.current.scrollTop = element.offsetTop + (list.current?.offsetTop ?? 0) - 12
    }
  }, [jump, width])

  const trackPage = () => {
    const scroller = scroll.current
    const container = list.current
    if (!scroller || !container) return
    const position = scroller.scrollTop - container.offsetTop + 32
    // Find the page at the top of the viewport without measuring every page.
    let low = 0
    let high = pages.length - 1
    while (low < high) {
      const mid = Math.ceil((low + high) / 2)
      if ((container.children[mid] as HTMLElement).offsetTop <= position) low = mid
      else high = mid - 1
    }
    const next = low + 1
    if (next !== activePage.current) {
      activePage.current = next
      onPage(next)
    }
  }

  return (
    <div
      ref={scroll}
      onScroll={trackPage}
      role="region"
      aria-label="PDF pages"
      tabIndex={0}
      className="relative min-h-0 flex-1 overflow-auto bg-sunken px-3 pt-3 [container-type:size] sm:px-6"
    >
      <div ref={selectionRef} className="mx-auto min-w-full" style={{ width }}>
        <div ref={list} className="relative mx-auto grid gap-4" style={{ width }}>
          {pages.map((number) => (
            <div
              key={number}
              data-pdf-page={number}
              className="relative bg-paper text-paper-ink shadow-lift"
              style={{ aspectRatio: 'var(--pdf-page-ratio, 0.7071)' }}
            >
              {(nearby.has(number) || page === number) && (
                <PdfCanvas
                  document={document}
                  page={number}
                  width={width}
                  annotations={byPage.get(number) ?? []}
                  onMeasure={measure}
                />
              )}
            </div>
          ))}
        </div>
        <div
          aria-hidden
          style={{
            height: `max(12px, calc(100cqh - ${width}px / var(--pdf-last-page-ratio, 0.7071) - 12px))`,
          }}
        />
      </div>
    </div>
  )
}
