import { Ellipsis } from 'lucide-react'
import { href } from '../../hooks/useRouter'
import { authorLine } from '../../services/format'
import type { Collection, Paper } from '../../types/domain'
import { IconButton } from '../ui/Button'
import { CollectionLabel, FavouriteButton, ReadingProgress } from './PaperParts'
import { shadeFor } from './collectionColor'

interface Props {
  paper: Paper
  collections: Collection[]
  onMore: (paper: Paper) => void
}

const byline = (paper: Paper) => [authorLine(paper), paper.year].filter(Boolean).join(', ')

/** Catalogue row: the coloured spine identifies the collection. */
export function PaperRow({ paper, collections, onMore }: Props) {
  return (
    <li className="relative flex items-stretch gap-4 py-4 pr-2 pl-4 sm:pr-3">
      <span
        aria-hidden
        className="w-1.5 shrink-0 rounded-full"
        style={{ background: shadeFor(collections, paper.collectionId) }}
      />
      <div className="min-w-0 flex-1">
        <h3 className="text-[1.05rem] leading-snug font-semibold">
          <a href={href('reader', paper.id)} className="hover:text-accent">
            {paper.title}
          </a>
        </h3>
        <p className="mt-1 truncate text-sm text-ink-soft">
          {byline(paper)}
          {paper.venue && (
            <>
              . <cite>{paper.venue}</cite>
            </>
          )}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
          <CollectionLabel collections={collections} id={paper.collectionId} />
          <ReadingProgress paper={paper} />
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-center gap-1 sm:flex-row sm:self-center">
        <FavouriteButton paper={paper} />
        <IconButton icon={Ellipsis} label={`More actions for ${paper.title}`} onClick={() => onMore(paper)} />
      </div>
    </li>
  )
}

/** Cover card: set like the head of an article's first page. */
export function PaperCard({ paper, collections, onMore }: Props) {
  return (
    <li className="flex flex-col overflow-hidden rounded-panel border border-line bg-surface">
      <span aria-hidden className="h-1.5" style={{ background: shadeFor(collections, paper.collectionId) }} />
      <a href={href('reader', paper.id)} className="group flex-1 px-5 pt-4 pb-3">
        <h3 className="line-clamp-3 text-[1.1rem] leading-snug font-semibold group-hover:text-accent">
          {paper.title}
        </h3>
        <p className="mt-2 text-sm text-ink-soft">{byline(paper)}</p>
        <p className="mt-3 line-clamp-3 font-serif text-[0.85rem] leading-relaxed text-ink-faint">
          {paper.abstract || 'No abstract recorded.'}
        </p>
      </a>
      <div className="flex items-center justify-between gap-2 border-t border-line py-1.5 pr-1.5 pl-5">
        <ReadingProgress paper={paper} />
        <div className="flex">
          <FavouriteButton paper={paper} />
          <IconButton
            icon={Ellipsis}
            label={`More actions for ${paper.title}`}
            onClick={() => onMore(paper)}
          />
        </div>
      </div>
    </li>
  )
}
