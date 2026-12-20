import { Star } from 'lucide-react'
import { dataStore } from '../../services'
import { progressOf } from '../../services/format'
import type { Collection, Id, Paper } from '../../types/domain'
import { IconButton } from '../ui/Button'
import { cx } from '../ui/cx'
import { collectionOf, shadeFor } from './collectionColor'

export function CollectionLabel({ collections, id }: { collections: Collection[]; id: Id | null }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 text-sm text-ink-soft">
      <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: shadeFor(collections, id) }} />
      <span className="truncate">{collectionOf(collections, id)?.name ?? 'Unfiled'}</span>
    </span>
  )
}

export function ReadingProgress({ paper, className }: { paper: Paper; className?: string }) {
  const value = progressOf(paper)
  const label =
    paper.status === 'read'
      ? 'Read'
      : paper.status === 'unread'
        ? 'Not started'
        : paper.pageCount
          ? `Page ${paper.currentPage} of ${paper.pageCount}`
          : 'Reading'
  return (
    <div className={cx('flex items-center gap-2.5 text-sm text-ink-faint', className)}>
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-sunken">
        <span
          className="block h-full rounded-full bg-accent"
          style={{ width: `${Math.round(value * 100)}%` }}
        />
      </span>
      <span className="whitespace-nowrap">{label}</span>
    </div>
  )
}

export function FavouriteButton({ paper, className }: { paper: Paper; className?: string }) {
  return (
    <IconButton
      icon={Star}
      className={cx(paper.favourite && '[&_svg]:fill-marker [&_svg]:text-[#a96b0c]', className)}
      label={paper.favourite ? 'Remove from favourites' : 'Add to favourites'}
      onClick={() => void dataStore.papers.update(paper.id, { favourite: !paper.favourite })}
    />
  )
}
