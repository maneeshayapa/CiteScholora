import { ChevronLeft, ChevronRight, Minus, Plus, StickyNote } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { HighlightColor } from '../../types/domain'
import { IconButton } from '../ui/Button'
import { highlightColors } from './highlightColors'

interface Props {
  page: number
  pageCount: number
  onPage: (page: number) => void
  zoom: number
  onZoom: (zoom: number) => void
  canHighlight: boolean
  highlightHint: string
  onHighlight: (color: HighlightColor) => void
  onNote: () => void
}

export function ReaderToolbar({
  page,
  pageCount,
  onPage,
  zoom,
  onZoom,
  canHighlight,
  highlightHint,
  onHighlight,
  onNote,
}: Props) {
  const [draft, setDraft] = useState(String(page))
  useEffect(() => setDraft(String(page)), [page])
  const commit = () => {
    const n = Number.parseInt(draft, 10)
    if (n >= 1 && n <= pageCount) onPage(n)
    else setDraft(String(page))
  }

  return (
    <div
      role="toolbar"
      aria-label="Reading controls"
      className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-b border-line bg-surface px-2 py-1.5"
    >
      <div className="flex items-center">
        <IconButton
          icon={ChevronLeft}
          label="Previous page"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        />
        <form
          onSubmit={(e) => {
            e.preventDefault()
            commit()
          }}
          className="flex items-center gap-1.5 text-sm text-ink-soft"
        >
          <label htmlFor="reader-page-number">Page</label>
          <input
            id="reader-page-number"
            aria-label="Page number"
            inputMode="numeric"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            className="h-8 w-11 rounded-md border border-line-strong bg-surface text-center font-semibold text-ink"
          />
          <span className="whitespace-nowrap">of {pageCount}</span>
        </form>
        <IconButton
          icon={ChevronRight}
          label="Next page"
          disabled={page >= pageCount}
          onClick={() => onPage(page + 1)}
        />
      </div>
      <div className="flex items-center">
        <IconButton icon={Minus} label="Zoom out" disabled={zoom <= 0.6} onClick={() => onZoom(zoom - 0.2)} />
        <span className="w-11 text-center text-sm text-ink-soft">{Math.round(zoom * 100)}%</span>
        <IconButton icon={Plus} label="Zoom in" disabled={zoom >= 2} onClick={() => onZoom(zoom + 0.2)} />
      </div>
      <div className="flex items-center gap-1">
        {highlightColors.map((c) => (
          <button
            key={c.value}
            type="button"
            aria-label={`Highlight selection in ${c.label.toLowerCase()}`}
            title={canHighlight ? `Highlight in ${c.label.toLowerCase()}` : highlightHint}
            disabled={!canHighlight}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => onHighlight(c.value)}
            className="flex size-9 items-center justify-center rounded-control hover:bg-sunken disabled:opacity-35"
          >
            <span className="size-5 rounded-full border border-black/15" style={{ background: c.swatch }} />
          </button>
        ))}
        <IconButton icon={StickyNote} label="Add a note to this page" onClick={onNote} />
      </div>
    </div>
  )
}
