import { useData } from '../../hooks/useData'
import { readerPageHref } from '../../hooks/useRouter'
import { authorLine } from '../../services/format'
import type { SourceReference } from '../../types/domain'
import { shadeFor } from '../papers/collectionColor'

/** A citation back to a page. Used under answers once an engine is connected. */
export function SourceCard({ source, index }: { source: SourceReference; index: number }) {
  const { papers, collections } = useData()
  const paper = papers.find((p) => p.id === source.paperId)
  if (!paper) return null
  return (
    <a
      href={readerPageHref(paper.id, source.page)}
      className="flex gap-3 rounded-control border border-line bg-surface p-3 hover:border-accent"
    >
      <span className="flex size-6 shrink-0 items-center justify-center rounded bg-marker text-sm font-bold text-[#171b3a]">
        {index}
      </span>
      <span
        className="min-w-0 border-l-2 pl-3"
        style={{ borderColor: shadeFor(collections, paper.collectionId) }}
      >
        <span className="line-clamp-2 font-serif text-sm font-semibold">{paper.title}</span>
        <span className="block text-sm text-ink-faint">
          {authorLine(paper)}
          {paper.year === null ? '' : `, ${paper.year}`}, page {source.page}
          {source.ocr && ' · OCR'}
        </span>
        {source.quote && <q className="mt-1 block text-sm text-ink-soft">{source.quote}</q>}
      </span>
    </a>
  )
}
