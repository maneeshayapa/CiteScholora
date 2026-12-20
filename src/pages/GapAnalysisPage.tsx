import { PlugZap, Telescope } from 'lucide-react'
import { useState } from 'react'
import { shade } from '../components/papers/collectionColor'
import { Button, LinkButton } from '../components/ui/Button'
import { FilterChip } from '../components/ui/Chip'
import { EmptyState, Notice } from '../components/ui/Feedback'
import { Page, PageHeader } from '../components/ui/Page'
import { Panel, SectionHeading } from '../components/ui/Panel'
import { cx } from '../components/ui/cx'
import { useData } from '../hooks/useData'
import { href } from '../hooks/useRouter'
import { buildCoverage } from '../services/analysis'
import { authorLine, plural } from '../services/format'

export function GapAnalysisPage() {
  const { papers, collections } = useData()
  const [collection, setCollection] = useState('all')
  const [picked, setPicked] = useState<{ topic: string; method: string } | null>(null)
  const scoped = papers.filter((p) => collection === 'all' || p.collectionId === collection)
  const { topics, methods, cells } = buildCoverage(scoped)
  const t = picked ? topics.indexOf(picked.topic) : -1
  const m = picked ? methods.indexOf(picked.method) : -1
  const found = t >= 0 && m >= 0 ? cells[t]![m]! : null
  const choose = (id: string) => {
    setCollection(id)
    setPicked(null)
  }

  return (
    <Page>
      <PageHeader
        title="Research gap analysis"
        description="See which topic and method combinations your reading has not covered."
        actions={<LinkButton href={href('workspace', 'gaps')}>Evidence-based gaps</LinkButton>}
      />
      {papers.length === 0 ? (
        <Panel>
          <EmptyState
            icon={Telescope}
            title="No papers to analyse"
            description="Add papers with topics and methods to build a coverage map."
            actions={
              <LinkButton href={href('upload')} variant="primary">
                Upload papers
              </LinkButton>
            }
          />
        </Panel>
      ) : (
        <>
          <div role="group" aria-label="Collection" className="-mx-1 flex gap-2 overflow-x-auto p-1">
            <FilterChip active={collection === 'all'} onClick={() => choose('all')}>
              Whole library
            </FilterChip>
            {collections.map((c) => (
              <FilterChip key={c.id} active={collection === c.id} onClick={() => choose(c.id)}>
                <span className="size-2.5 rounded-[3px]" style={{ background: shade(c.color) }} />
                {c.name}
              </FilterChip>
            ))}
          </div>

          <div className="mt-5 grid gap-6 xl:grid-cols-[minmax(0,1fr)_21rem]">
            <div className="min-w-0 space-y-4">
              <Panel className="p-4 sm:p-5">
                <SectionHeading
                  title="Coverage map"
                  action={<span className="text-sm text-ink-faint">{plural(scoped.length, 'paper')}</span>}
                />
                {topics.length === 0 || methods.length === 0 ? (
                  <p className="py-8 text-ink-faint">
                    These papers have no topics and methods recorded, so a map cannot be drawn.
                  </p>
                ) : (
                  <div className="overflow-x-auto pb-1">
                    <table className="w-full border-separate border-spacing-1 text-sm">
                      <thead>
                        <tr>
                          <th scope="col" className="text-left font-normal text-ink-faint">
                            Topic by method
                          </th>
                          {methods.map((x) => (
                            <th key={x} scope="col" className="min-w-20 px-1 pb-1 align-bottom font-semibold">
                              {x}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {topics.map((topic, i) => (
                          <tr key={topic}>
                            <th
                              scope="row"
                              className="pr-3 text-left font-semibold whitespace-nowrap first-letter:uppercase"
                            >
                              {topic}
                            </th>
                            {methods.map((method, j) => {
                              const count = cells[i]![j]!.length
                              const active = i === t && j === m
                              return (
                                <td key={method}>
                                  <button
                                    type="button"
                                    aria-pressed={active}
                                    aria-label={`${topic} with ${method}: ${plural(count, 'paper')}`}
                                    onClick={() => setPicked({ topic, method })}
                                    className={cx(
                                      'h-12 w-full rounded-md text-base font-bold',
                                      count === 0
                                        ? 'border border-dashed border-line-strong text-ink-faint hover:bg-marker-soft'
                                        : count === 1
                                          ? 'bg-accent-soft text-accent'
                                          : 'bg-accent text-on-accent',
                                      active && 'outline-3 outline-offset-1 outline-[#d9a800]',
                                    )}
                                  >
                                    {count || ''}
                                  </button>
                                </td>
                              )
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <p className="mt-3 text-sm text-ink-faint">
                  Dashed cells have no paper. The map shows the most frequent topics and methods.
                </p>
              </Panel>
              <Notice>
                An empty cell is a gap in this library. It does not show that nobody has studied the
                combination. Check a literature database before claiming a gap.
              </Notice>
            </div>

            <aside className="space-y-4">
              <Panel className="p-5" aria-live="polite">
                {!picked || !found ? (
                  <>
                    <h2 className="text-lg font-semibold">Inspect a combination</h2>
                    <p className="mt-2 text-ink-soft">Select a cell to see the papers behind it.</p>
                  </>
                ) : (
                  <>
                    <h2 className="text-lg leading-snug font-semibold">
                      {picked.method} on {picked.topic}
                    </h2>
                    {found.length === 0 ? (
                      <>
                        <p className="mt-2 text-ink-soft">
                          No paper in this selection combines the two. A question to test:
                        </p>
                        <p className="mt-3 font-serif leading-8">
                          <span className="marker-stroke">
                            What would a study using {picked.method.toLowerCase()} add to work on{' '}
                            {picked.topic}?
                          </span>
                        </p>
                        <p className="mt-2 text-sm text-ink-faint">
                          This prompt is a fixed template, not an AI finding.
                        </p>
                      </>
                    ) : (
                      <ul className="mt-3 divide-y divide-line">
                        {found.map((p) => (
                          <li key={p.id} className="py-3">
                            <a
                              href={href('reader', p.id)}
                              className="font-serif leading-snug font-semibold hover:text-accent"
                            >
                              {p.title}
                            </a>
                            <p className="text-sm text-ink-faint">{authorLine(p)}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </Panel>
              <Panel className="border-dashed p-5">
                <PlugZap size={20} className="text-ink-faint" aria-hidden />
                <h2 className="mt-2 text-lg font-semibold">Written gap analysis</h2>
                <p className="mt-1 mb-4 text-ink-soft">
                  Reading the full text for unanswered questions and conflicting results needs an AI engine.
                </p>
                <Button disabled className="w-full">
                  Generate analysis
                </Button>
              </Panel>
            </aside>
          </div>
        </>
      )}
    </Page>
  )
}
