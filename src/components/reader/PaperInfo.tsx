import { Network, Quote } from 'lucide-react'
import { href } from '../../hooks/useRouter'
import { fileSize } from '../../services/format'
import type { Collection, Paper } from '../../types/domain'
import { CollectionLabel } from '../papers/PaperParts'
import { LinkButton } from '../ui/Button'
import { Tag } from '../ui/Chip'

export function PaperInfo({ paper, collections }: { paper: Paper; collections: Collection[] }) {
  const facts: [string, string | undefined][] = [
    ['Authors', paper.authors.map((a) => `${a.given} ${a.family}`).join(', ')],
    ['Year', paper.year?.toString()],
    ['Published in', paper.venue],
    ['Method', paper.methods.join(', ')],
    ['Sample', paper.sampleSize],
    ['DOI', paper.doi],
    [
      'File',
      paper.source.kind === 'imported'
        ? `${paper.source.fileName}, ${fileSize(paper.source.sizeBytes)}`
        : 'No PDF attached',
    ],
  ]
  return (
    <div className="space-y-5 p-5">
      <CollectionLabel collections={collections} id={paper.collectionId} />
      <h2 className="text-lg leading-snug font-semibold">{paper.title}</h2>
      <dl className="space-y-3">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-ink-faint">{label}</dt>
            <dd className="break-words">{value || 'Not recorded'}</dd>
          </div>
        ))}
      </dl>
      {paper.keywords.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {paper.keywords.map((k) => (
            <Tag key={k}>{k}</Tag>
          ))}
        </div>
      )}
      {paper.abstract && (
        <div>
          <h3 className="mb-1 font-semibold">Abstract</h3>
          <p className="font-serif text-[0.92rem] leading-7 text-ink-soft">{paper.abstract}</p>
        </div>
      )}
      <div className="flex gap-2">
        <LinkButton size="sm" icon={Quote} href={href('citations', paper.id)}>
          Cite
        </LinkButton>
        <LinkButton size="sm" icon={Network} href={href('related', paper.id)}>
          Related
        </LinkButton>
      </div>
    </div>
  )
}
