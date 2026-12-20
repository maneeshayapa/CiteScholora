import { Copy, Download, FileText, Quote, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { CitationText } from '../components/papers/CitationText'
import { shadeFor } from '../components/papers/collectionColor'
import { Button, IconButton, LinkButton } from '../components/ui/Button'
import { EmptyState, Notice } from '../components/ui/Feedback'
import { SearchInput } from '../components/ui/Field'
import { Page, PageHeader } from '../components/ui/Page'
import { Panel, SectionHeading } from '../components/ui/Panel'
import { Segmented } from '../components/ui/Segmented'
import { useData } from '../hooks/useData'
import { usePreferences } from '../hooks/usePreferences'
import { href } from '../hooks/useRouter'
import { useToast } from '../hooks/useToast'
import { citationStyles, formatCitation, runsToText } from '../services/citationFormatter'
import { authorLine, plural } from '../services/format'
import { platform } from '../services/platform'
import { createWordDocument, wordSources } from '../services/wordDocuments'
import type { Paper } from '../types/domain'

const missing = (p: Paper) =>
  [!p.authors.length && 'authors', !p.year && 'year', !p.venue && 'venue'].filter(Boolean) as string[]

export function CitationsPage({ paperId }: { paperId: string | null }) {
  const { papers, collections } = useData()
  const { preferences, update } = usePreferences()
  const toast = useToast()
  const style = preferences.citationStyle
  const [query, setQuery] = useState('')
  const [ids, setIds] = useState<string[]>(() => (paperId ? [paperId] : papers.slice(0, 3).map((p) => p.id)))

  const chosen = ids.map((id) => papers.find((p) => p.id === id)).filter((p): p is Paper => Boolean(p))
  // IEEE numbers in the order chosen; the others are alphabetical.
  const ordered =
    style === 'ieee'
      ? chosen
      : [...chosen].sort((a, b) =>
          (a.authors[0]?.family ?? a.title).localeCompare(b.authors[0]?.family ?? b.title),
        )
  const entries = ordered.map((paper, i) => ({ paper, runs: formatCitation(paper, style, i + 1) }))
  const all = entries.map((e) => runsToText(e.runs)).join('\n\n')
  const listed = papers.filter((p) =>
    `${p.title} ${authorLine(p)}`.toLowerCase().includes(query.trim().toLowerCase()),
  )

  const copy = async (text: string) =>
    toast(
      (await platform.copyText(text)) ? 'Copied' : 'Copy was blocked. Select the text and copy it manually.',
    )
  const download = () => platform.saveTextFile(style === 'bibtex' ? 'references.bib' : 'references.txt', all)
  const downloadWord = async () => {
    try {
      const document = await createWordDocument(
        [
          { text: 'References', style: 'Heading1' },
          ...entries.map(({ runs }) => ({ text: runs, style: 'Reference' as const })),
        ],
        ordered,
      )
      platform.saveFile('references.docx', document)
    } catch {
      toast('The Word document could not be created')
    }
  }

  return (
    <Page>
      <PageHeader
        title="Citation manager"
        description="Choose papers, pick a style and copy or export your reference list."
      />
      {papers.length === 0 ? (
        <Panel>
          <EmptyState
            icon={Quote}
            title="No papers to cite"
            description="References are built from the papers in your library."
            actions={
              <LinkButton href={href('upload')} variant="primary">
                Upload papers
              </LinkButton>
            }
          />
        </Panel>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[22rem_minmax(0,1fr)]">
          <section aria-label="Choose papers" className="min-w-0">
            <SearchInput
              label="Find a paper"
              placeholder="Find by title or author"
              value={query}
              onChange={setQuery}
            />
            <div className="my-2 flex items-center justify-between text-sm text-ink-faint">
              <span>{ids.length} selected</span>
              <span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setIds([...new Set([...ids, ...listed.map((p) => p.id)])])}
                >
                  Select all
                </Button>
                <Button size="sm" variant="ghost" disabled={!ids.length} onClick={() => setIds([])}>
                  Clear
                </Button>
              </span>
            </div>
            <Panel className="max-h-80 overflow-y-auto xl:max-h-[32rem]">
              {listed.length === 0 ? (
                <p className="p-4 text-ink-faint">No paper matches that search.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {listed.map((p) => (
                    <li key={p.id}>
                      <label className="flex cursor-pointer gap-3 p-3.5 hover:bg-sunken">
                        <input
                          type="checkbox"
                          className="mt-1 size-4 shrink-0 accent-[var(--accent)]"
                          checked={ids.includes(p.id)}
                          onChange={(e) =>
                            setIds(e.target.checked ? [...ids, p.id] : ids.filter((id) => id !== p.id))
                          }
                        />
                        <span
                          className="min-w-0 border-l-2 pl-3"
                          style={{ borderColor: shadeFor(collections, p.collectionId) }}
                        >
                          <span className="line-clamp-2 leading-snug font-semibold">{p.title}</span>
                          <span className="text-sm text-ink-faint">
                            {authorLine(p)}
                            {p.year && `, ${p.year}`}
                          </span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </section>

          <section aria-label="Reference list" className="min-w-0">
            <Segmented
              label="Citation style"
              options={citationStyles}
              value={style}
              onChange={(citationStyle) => update({ citationStyle })}
              className="flex w-full sm:inline-flex sm:w-auto"
            />
            <div className="mt-4">
              <SectionHeading
                title={style === 'bibtex' ? 'BibTeX entries' : 'Reference list'}
                action={
                  <div className="flex gap-2">
                    <Button size="sm" icon={Download} disabled={!entries.length} onClick={download}>
                      Export
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      icon={Copy}
                      disabled={!entries.length}
                      onClick={() => void copy(all)}
                    >
                      Copy all
                    </Button>
                  </div>
                }
              />
              <div className="mb-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  icon={FileText}
                  disabled={!entries.length || style === 'bibtex'}
                  onClick={() => void downloadWord()}
                >
                  Download Word document
                </Button>
                <Button
                  size="sm"
                  icon={Download}
                  disabled={!entries.length}
                  onClick={() => platform.saveTextFile('CiteScholora-sources.xml', wordSources(ordered))}
                >
                  Export Word sources
                </Button>
              </div>
              <p className="mb-3 text-sm text-ink-soft">
                In Word for Windows, import the sources using References → Manage Sources → Browse, then copy
                them to the current list and use Insert Citation.
              </p>
            </div>
            <Panel>
              {entries.length === 0 ? (
                <EmptyState
                  icon={Quote}
                  title="Select papers to cite"
                  description={`Your ${plural(papers.length, 'paper')} can be added from the list.`}
                />
              ) : (
                <ul className="divide-y divide-line">
                  {entries.map(({ paper, runs }) => (
                    <li key={paper.id} className="flex items-start gap-2 p-4 sm:px-6">
                      <div className="min-w-0 flex-1">
                        <CitationText runs={runs} mono={style === 'bibtex'} />
                        {missing(paper).length > 0 && (
                          <p className="mt-1 flex items-center gap-1.5 text-sm text-danger">
                            <TriangleAlert size={14} aria-hidden />
                            Missing {missing(paper).join(', ')}
                          </p>
                        )}
                      </div>
                      <IconButton
                        icon={Copy}
                        label={`Copy citation for ${paper.title}`}
                        onClick={() => void copy(runsToText(runs))}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Notice className="mt-4">
              Check each reference against your institution's style guide and the source record. Formatting
              uses the metadata saved in your library; copied plain text does not preserve italics.
            </Notice>
          </section>
        </div>
      )}
    </Page>
  )
}
