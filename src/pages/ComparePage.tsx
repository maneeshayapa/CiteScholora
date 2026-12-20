import { Columns3, Download, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { PaperPicker } from '../components/papers/PaperPicker'
import { shadeFor } from '../components/papers/collectionColor'
import { Button, IconButton, LinkButton } from '../components/ui/Button'
import { Tag } from '../components/ui/Chip'
import { EmptyState, Notice } from '../components/ui/Feedback'
import { Page, PageHeader } from '../components/ui/Page'
import { Panel } from '../components/ui/Panel'
import { setComparison, useComparison } from '../hooks/useComparison'
import { useData } from '../hooks/useData'
import { href } from '../hooks/useRouter'
import { authorLine } from '../services/format'
import { platform } from '../services/platform'
import type { Paper } from '../types/domain'

const MAX = 4
const rows: {
  label: string
  value: (p: Paper) => string
  terms?: (p: Paper) => string[]
  serif?: boolean
}[] = [
  { label: 'Year', value: (p) => p.year?.toString() ?? '' },
  { label: 'Published in', value: (p) => p.venue },
  { label: 'Method', value: (p) => p.methods.join(', '), terms: (p) => p.methods },
  { label: 'Sample', value: (p) => p.sampleSize ?? '' },
  { label: 'Keywords', value: (p) => p.keywords.join(', '), terms: (p) => p.keywords },
  { label: 'Abstract', value: (p) => p.abstract, serif: true },
  { label: 'Length', value: (p) => (p.pageCount ? `${p.pageCount} pages` : '') },
]

const csvCell = (s: string) => `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`

export function ComparePage() {
  const { papers, collections } = useData()
  const chosen = useComparison()
  const ids = (chosen ?? papers.slice(0, 2).map((p) => p.id)).filter((id) => papers.some((p) => p.id === id))
  const selected = ids.map((id) => papers.find((p) => p.id === id)!)

  const cell = (row: (typeof rows)[number], paper: Paper): ReactNode => {
    if (!row.value(paper)) return <span className="text-ink-faint">Not recorded</span>
    if (!row.terms)
      return (
        <span className={row.serif ? 'font-serif text-[0.92rem] leading-7' : ''}>{row.value(paper)}</span>
      )
    return (
      <span className="flex flex-wrap gap-1.5">
        {row.terms(paper).map((t) => {
          const shared = selected.some((other) => other.id !== paper.id && row.terms!(other).includes(t))
          return (
            <Tag key={t} className={shared ? 'bg-marker-soft text-ink' : ''}>
              {t}
            </Tag>
          )
        })}
      </span>
    )
  }
  const exportCsv = () => {
    const table = [
      ['Field', ...selected.map((p) => p.title)],
      ['Authors', ...selected.map((p) => p.authors.map((a) => `${a.given} ${a.family}`).join('; '))],
      ...rows.map((r) => [r.label, ...selected.map(r.value)]),
    ]
    platform.saveTextFile('comparison.csv', table.map((line) => line.map(csvCell).join(',')).join('\r\n'))
  }
  const heading = (p: Paper) => (
    <div className="border-t-4 pt-3" style={{ borderColor: shadeFor(collections, p.collectionId) }}>
      <div className="flex items-start gap-1">
        <a
          href={href('reader', p.id)}
          className="min-w-0 flex-1 font-serif leading-snug font-semibold hover:text-accent"
        >
          {p.title}
        </a>
        <IconButton
          icon={X}
          label={`Remove ${p.title}`}
          className="-mt-2 size-8"
          onClick={() => setComparison(ids.filter((id) => id !== p.id))}
        />
      </div>
      <p className="mt-1 text-sm font-normal text-ink-faint">{authorLine(p)}</p>
    </div>
  )

  return (
    <Page>
      <PageHeader
        title="Paper comparison"
        description={`Set up to ${MAX} papers side by side.`}
        actions={
          <Button icon={Download} disabled={selected.length < 2} onClick={exportCsv}>
            Export CSV
          </Button>
        }
      />
      <LinkButton href={href('workspace', 'matrix')} className="mb-4">
        Evidence-based literature matrix
      </LinkButton>
      {papers.length < 2 ? (
        <Panel>
          <EmptyState
            icon={Columns3}
            title="Add two papers to compare"
            description="Comparison needs at least two papers in your library."
            actions={
              <LinkButton href={href('upload')} variant="primary">
                Upload papers
              </LinkButton>
            }
          />
        </Panel>
      ) : (
        <>
          {ids.length < MAX && (
            <PaperPicker
              label="Add a paper to compare"
              placeholder="Add a paper to compare"
              papers={papers}
              exclude={ids}
              value=""
              onChange={(id) => id && setComparison([...ids, id])}
              className="max-w-xl"
            />
          )}
          {selected.length < 2 ? (
            <Panel className="mt-5">
              <EmptyState
                icon={Columns3}
                title={selected.length ? 'Choose one more paper' : 'Choose papers to compare'}
                description="Pick from the list above. Shared methods and keywords will be marked."
              />
            </Panel>
          ) : (
            <>
              <p className="mt-4 mb-3 text-sm text-ink-soft">
                <span className="marker-stroke">Marked terms</span> appear in more than one selected paper.
              </p>
              <Panel className="hidden overflow-x-auto md:block">
                <table
                  className="w-full table-fixed border-collapse text-left"
                  style={{ minWidth: `${9 + selected.length * 15}rem` }}
                >
                  <thead>
                    <tr>
                      <th scope="col" className="w-36 p-4">
                        <span className="sr-only">Field</span>
                      </th>
                      {selected.map((p) => (
                        <th key={p.id} scope="col" className="p-4 align-top">
                          {heading(p)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.label} className="border-t border-line align-top">
                        <th scope="row" className="p-4 font-semibold text-ink-soft">
                          {r.label}
                        </th>
                        {selected.map((p) => (
                          <td key={p.id} className="p-4 break-words">
                            {cell(r, p)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>
              <div className="space-y-5 md:hidden">
                <Panel className="space-y-4 p-4">
                  {selected.map((p, i) => (
                    <div key={p.id} className="flex gap-3">
                      <span className="font-bold text-accent">{String.fromCharCode(65 + i)}</span>
                      <div className="min-w-0 flex-1">{heading(p)}</div>
                    </div>
                  ))}
                </Panel>
                {rows.map((r) => (
                  <Panel key={r.label} className="p-4">
                    <h2 className="mb-2 font-semibold">{r.label}</h2>
                    <ul className="divide-y divide-line">
                      {selected.map((p, i) => (
                        <li key={p.id} className="flex gap-3 py-2.5">
                          <span className="font-bold text-accent" aria-label={p.title}>
                            {String.fromCharCode(65 + i)}
                          </span>
                          <div className="min-w-0">{cell(r, p)}</div>
                        </li>
                      ))}
                    </ul>
                  </Panel>
                ))}
              </div>
              <Notice className="mt-5">
                Use the literature matrix for comparisons backed by page excerpts.
              </Notice>
            </>
          )}
        </>
      )}
    </Page>
  )
}
