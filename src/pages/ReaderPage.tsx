import { ArrowLeft, BookOpen, Info, PanelRight, Sparkles, StickyNote } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NotesPanel } from '../components/reader/NotesPanel'
import { OnlinePaperDetails } from '../components/reader/OnlinePaperDetails'
import { PaperInfo } from '../components/reader/PaperInfo'
import { PdfPages } from '../components/reader/PdfPages'
import { ReaderAssistant } from '../components/reader/ReaderAssistant'
import { ReaderToolbar } from '../components/reader/ReaderToolbar'
import { IconButton, LinkButton } from '../components/ui/Button'
import { EmptyState, Skeleton } from '../components/ui/Feedback'
import { PaperPicker } from '../components/papers/PaperPicker'
import { Segmented } from '../components/ui/Segmented'
import { cx } from '../components/ui/cx'
import { useData } from '../hooks/useData'
import { useElementWidth } from '../hooks/useElementWidth'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { usePdfDocument } from '../hooks/usePdfDocument'
import { href, navigate } from '../hooks/useRouter'
import { useTextSelection } from '../hooks/useTextSelection'
import { useToast } from '../hooks/useToast'
import { dataStore } from '../services'
import type { HighlightColor, Paper } from '../types/domain'

type Pane = 'page' | 'info' | 'notes' | 'ask'

export function ReaderPage({ paperId, initialPage }: { paperId: string | null; initialPage?: number }) {
  const { papers, collections } = useData()
  const fallback = [...papers].sort((a, b) => (b.openedAt ?? '').localeCompare(a.openedAt ?? ''))[0]
  const [initialId] = useState(paperId ?? fallback?.id)
  const paper = papers.find((p) => p.id === initialId)
  if (!paper) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No paper to read"
        description="Choose a paper from your library, or upload a PDF."
        className="py-24"
        actions={
          <>
            <LinkButton href={href('library')} variant="primary">
              Open library
            </LinkButton>
            <LinkButton href={href('upload')}>Upload papers</LinkButton>
          </>
        }
      />
    )
  }
  if (paper.source.kind === 'online')
    return <OnlinePaperDetails key={paper.id} paper={paper} collections={collections} />
  return <Workspace key={paper.id} paper={paper} initialPage={initialPage} />
}

function Workspace({ paper, initialPage }: { paper: Paper; initialPage?: number }) {
  const { papers, collections, annotations } = useData()
  const wide = useMediaQuery('(min-width: 1280px)')
  const pdf = usePdfDocument(paper)
  const toast = useToast()
  const [requestedPage, setPage] = useState(initialPage ?? paper.currentPage)
  const [jump, setJump] = useState<{ page: number } | null>(null)
  const [zoom, setZoom] = useState(1)
  const [pane, setPane] = useState<Pane>('page')
  const [side, setSide] = useState<'ask' | 'notes'>('ask')
  const [showInfo, setShowInfo] = useState(true)
  const [showSide, setShowSide] = useState(true)
  const [viewport, available] = useElementWidth<HTMLDivElement>()
  const noteInput = useRef<HTMLTextAreaElement>(null)
  const [focusNote, setFocusNote] = useState(false)

  const pageCount = pdf.status === 'ready' ? pdf.document.numPages : (paper.pageCount ?? 1)
  const page = Math.min(requestedPage, pageCount)
  const { ref: selectionRef, selected } = useTextSelection<HTMLDivElement>()
  const mine = annotations.filter((a) => a.paperId === paper.id)
  const width = Math.max(0, Math.min(available - 48, 720)) * zoom

  useEffect(() => {
    if (pdf.status === 'ready' && (wide || pane === 'page'))
      void dataStore.activity.visit(paper.id, page).catch(() => {})
  }, [pdf.status, paper.id, page, wide, pane])

  useEffect(() => {
    void dataStore.papers
      .update(paper.id, {
        openedAt: new Date().toISOString(),
        status: paper.status === 'unread' ? 'reading' : paper.status,
      })
      .catch(() => toast('Reading progress could not be saved'))
    // Runs once per opened paper.
  }, [paper.id]) // eslint-disable-line

  useEffect(() => {
    if (focusNote && noteInput.current) {
      noteInput.current.focus()
      setFocusNote(false)
    }
  }, [focusNote, side, pane, showSide])

  const rememberPage = (next: number) => {
    setPage(next)
    void dataStore.papers
      .update(paper.id, { currentPage: next })
      .catch(() => toast('Reading progress could not be saved'))
  }
  const goTo = (next: number) => {
    const clamped = Math.min(Math.max(next, 1), pageCount)
    setJump({ page: clamped })
    if (clamped !== page) rememberPage(clamped)
  }
  const highlight = async (color: HighlightColor) => {
    if (!selected?.rectangles?.length) return
    try {
      await dataStore.annotations.add({
        paperId: paper.id,
        page: selected.page,
        quote: selected.text,
        note: '',
        color,
        rectangles: selected.rectangles,
      })
      window.getSelection()?.removeAllRanges()
      toast('Highlight added')
    } catch {
      toast('Highlight could not be saved')
    }
  }
  const addNote = () => {
    setSide('notes')
    setShowSide(true)
    setPane('notes')
    setFocusNote(true)
  }

  const document_ = (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <ReaderToolbar
        page={page}
        pageCount={pageCount}
        onPage={goTo}
        zoom={zoom}
        onZoom={(z) => setZoom(Math.round(z * 10) / 10)}
        canHighlight={Boolean(selected?.rectangles?.length)}
        highlightHint="Select text within a single PDF page"
        onHighlight={(c) => void highlight(c)}
        onNote={addNote}
      />
      <div ref={viewport} className="flex min-h-0 w-full flex-1 flex-col">
        {pdf.status === 'ready' && width > 0 ? (
          <PdfPages
            document={pdf.document}
            page={page}
            jump={jump}
            width={width}
            annotations={mine}
            selectionRef={selectionRef}
            onPage={rememberPage}
          />
        ) : (
          <div className="min-h-0 flex-1 overflow-auto bg-sunken p-3 sm:p-6">
            <div
              ref={selectionRef}
              className="mx-auto bg-paper text-paper-ink shadow-lift"
              style={{ width: width || '100%' }}
            >
              {pdf.status === 'loading' && (
                <div role="status" aria-label="Opening PDF" className="space-y-4 p-10">
                  <Skeleton className="h-7 w-3/4" />
                  {Array.from({ length: 12 }, (_, i) => (
                    <Skeleton key={i} className="h-3 w-full" />
                  ))}
                </div>
              )}
              {pdf.status === 'error' && (
                <p role="alert" className="p-10 text-center">
                  {pdf.message}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
  const notes = (
    <NotesPanel
      paperId={paper.id}
      page={page}
      annotations={mine}
      onJump={(p) => {
        goTo(p)
        setPane('page')
      }}
      inputRef={noteInput}
    />
  )

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-line bg-surface px-2 py-1.5 lg:px-4">
        <IconButton icon={ArrowLeft} label="Back to library" onClick={() => navigate('library')} />
        <PaperPicker
          label="Open paper"
          papers={papers}
          value={paper.id}
          onChange={(id) => navigate('reader', id)}
          className="min-w-0 flex-1 xl:max-w-xl [&_select]:h-9 [&_select]:truncate [&_select]:font-serif [&_select]:font-semibold"
        />
        {wide && (
          <div className="ml-auto flex gap-1">
            <IconButton
              icon={Info}
              label="Paper details panel"
              active={showInfo}
              onClick={() => setShowInfo(!showInfo)}
            />
            <IconButton
              icon={PanelRight}
              label="Assistant and notes panel"
              active={showSide}
              onClick={() => setShowSide(!showSide)}
            />
          </div>
        )}
      </div>

      {wide ? (
        <div className="flex min-h-0 flex-1">
          {showInfo && (
            <aside
              aria-label="Paper information"
              className="w-72 shrink-0 overflow-y-auto border-r border-line bg-surface"
            >
              <PaperInfo paper={paper} collections={collections} />
            </aside>
          )}
          {document_}
          {showSide && (
            <aside
              aria-label="Assistant and notes"
              className="flex w-[22rem] shrink-0 flex-col border-l border-line bg-canvas"
            >
              <div className="border-b border-line bg-surface p-2">
                <Segmented
                  label="Side panel"
                  className="flex w-full"
                  value={side}
                  onChange={setSide}
                  options={[
                    { value: 'ask', label: 'Assistant' },
                    { value: 'notes', label: `Notes (${mine.length})` },
                  ]}
                />
              </div>
              <div className={cx('min-h-0 flex-1', side === 'notes' && 'overflow-y-auto')}>
                {side === 'ask' ? <ReaderAssistant paper={paper} /> : notes}
              </div>
            </aside>
          )}
        </div>
      ) : (
        <>
          {pane === 'page' ? (
            document_
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto">
              {pane === 'info' && <PaperInfo paper={paper} collections={collections} />}
              {pane === 'notes' && notes}
              {pane === 'ask' && <ReaderAssistant paper={paper} />}
            </div>
          )}
          <div
            role="group"
            aria-label="Reader panels"
            className="grid grid-cols-4 border-t border-line bg-surface"
          >
            {(
              [
                ['page', 'Page', BookOpen],
                ['info', 'Details', Info],
                ['notes', 'Notes', StickyNote],
                ['ask', 'Ask', Sparkles],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                aria-pressed={pane === value}
                onClick={() => setPane(value)}
                className={cx(
                  'flex h-12 items-center justify-center gap-1.5 border-t-2 text-sm font-semibold',
                  pane === value ? 'border-accent text-accent' : 'border-transparent text-ink-faint',
                )}
              >
                <Icon size={16} aria-hidden />
                {label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
