import { href } from '../../hooks/useRouter'
import { plural } from '../../services/format'
import type { Collection, Paper } from '../../types/domain'
import { shade } from '../papers/collectionColor'
import { Panel, TextLink } from '../ui/Panel'

export function LibrarySummary({ papers, collections }: { papers: Paper[]; collections: Collection[] }) {
  const parts = [
    ...collections.map((c) => ({
      name: c.name,
      color: shade(c.color),
      count: papers.filter((p) => p.collectionId === c.id).length,
    })),
    { name: 'Unfiled', color: 'var(--line-strong)', count: papers.filter((p) => !p.collectionId).length },
  ].filter((p) => p.count > 0)

  return (
    <Panel className="p-5" aria-label="Library summary">
      <div className="flex items-baseline justify-between gap-3">
        <p>
          <span className="font-serif text-4xl font-semibold">{papers.length}</span>{' '}
          <span className="text-ink-soft">{papers.length === 1 ? 'paper' : 'papers'} in library</span>
        </p>
        <TextLink href={href('library')}>Open library</TextLink>
      </div>
      <div aria-hidden className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full bg-sunken">
        {parts.map((p) => (
          <span key={p.name} style={{ flexGrow: p.count, background: p.color }} />
        ))}
      </div>
      <ul className="mt-4 space-y-2">
        {parts.map((p) => (
          <li key={p.name} className="flex items-center gap-2.5 text-[0.95rem]">
            <span className="size-2.5 rounded-[3px]" style={{ background: p.color }} />
            {p.name}
            <span className="ml-auto text-ink-faint">{p.count}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 border-t border-line pt-3 text-sm text-ink-faint">
        {plural(papers.filter((p) => p.status === 'read').length, 'paper')} read,{' '}
        {papers.filter((p) => p.status === 'reading').length} in progress
      </p>
    </Panel>
  )
}
