import { BookOpen, Sparkles } from 'lucide-react'
import { href } from '../../hooks/useRouter'
import { authorLine, progressOf } from '../../services/format'
import type { Annotation, Collection, Paper } from '../../types/domain'
import { CollectionLabel } from '../papers/PaperParts'
import { LinkButton } from '../ui/Button'
import { Panel } from '../ui/Panel'

export function ContinueReading({
  paper,
  collections,
  annotation,
}: {
  paper: Paper
  collections: Collection[]
  annotation?: Annotation
}) {
  const percent = Math.round(progressOf(paper) * 100)
  return (
    <Panel aria-label="Continue reading" className="overflow-hidden">
      <div className="grid md:grid-cols-[1fr_15rem]">
        <div className="p-5 sm:p-7">
          <CollectionLabel collections={collections} id={paper.collectionId} />
          <h2 className="mt-3 text-2xl leading-snug font-semibold sm:text-[1.7rem]">{paper.title}</h2>
          <p className="mt-2 text-ink-soft">{[authorLine(paper), paper.year].filter(Boolean).join(', ')}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            <LinkButton href={href('reader', paper.id)} variant="primary" icon={BookOpen}>
              {paper.status === 'read' ? 'Open again' : 'Continue reading'}
            </LinkButton>
            <LinkButton href={href('assistant', paper.id)} icon={Sparkles}>
              Ask about it
            </LinkButton>
          </div>
          <div className="mt-7">
            <div className="h-1.5 overflow-hidden rounded-full bg-sunken">
              <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
            </div>
            <p className="mt-2 text-sm text-ink-faint">
              {paper.pageCount
                ? `Page ${paper.currentPage} of ${paper.pageCount}, ${percent}% read`
                : 'Open to start reading'}
            </p>
          </div>
        </div>
        <div className="border-t border-line bg-sunken p-5 md:border-t-0 md:border-l">
          <p className="mb-3 text-sm font-semibold text-ink-soft">
            {annotation ? `Your last highlight, page ${annotation.page}` : 'No highlights yet'}
          </p>
          {annotation ? (
            <>
              <blockquote className="font-serif leading-8">
                <span className="marker-stroke">{annotation.quote || annotation.note}</span>
              </blockquote>
              {annotation.quote && annotation.note && (
                <p className="mt-3 text-sm text-ink-soft">{annotation.note}</p>
              )}
            </>
          ) : (
            <p className="text-sm text-ink-faint">Passages you mark while reading appear here.</p>
          )}
        </div>
      </div>
    </Panel>
  )
}
