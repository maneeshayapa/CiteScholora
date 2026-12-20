import { Columns3, Network } from 'lucide-react'
import { useState } from 'react'
import { OnlineRelatedPapers } from '../components/papers/OnlineRelatedPapers'
import { PaperPicker } from '../components/papers/PaperPicker'
import { CollectionLabel } from '../components/papers/PaperParts'
import { shadeFor } from '../components/papers/collectionColor'
import { Button, LinkButton } from '../components/ui/Button'
import { Tag } from '../components/ui/Chip'
import { EmptyState } from '../components/ui/Feedback'
import { Page, PageHeader } from '../components/ui/Page'
import { Panel } from '../components/ui/Panel'
import { setComparison } from '../hooks/useComparison'
import { useData } from '../hooks/useData'
import { href, navigate } from '../hooks/useRouter'
import { findRelated } from '../services/analysis'
import { authorLine, plural } from '../services/format'

export function RelatedPage({ paperId }: { paperId: string | null }) {
  const { papers, collections } = useData()
  const [chosen, setChosen] = useState(paperId ?? '')
  const seed = papers.find((p) => p.id === chosen) ?? papers.find((p) => p.keywords.length > 0) ?? papers[0]
  const related = seed ? findRelated(seed, papers) : []

  return (
    <Page className="max-w-[960px]">
      <PageHeader
        title="Related research"
        description="Find related papers online and compare matches already in your library."
        actions={<LinkButton href={href('workspace')}>Find research by topic</LinkButton>}
      />
      {seed && <PaperPicker label="Starting paper" papers={papers} value={seed.id} onChange={setChosen} />}
      <OnlineRelatedPapers key={seed?.id ?? 'none'} seed={seed} library={papers} />
      <h2 className="mt-7 text-lg font-semibold">Matches in your library</h2>
      {!seed ? (
        <Panel className="mt-3">
          <EmptyState
            icon={Network}
            title="Nothing to relate yet"
            description="Add at least two papers to see how they connect."
            actions={
              <LinkButton href={href('upload')} variant="primary">
                Upload papers
              </LinkButton>
            }
          />
        </Panel>
      ) : (
        <>
          <div className="mt-7 rounded-panel bg-rail p-5 text-rail-ink">
            <p className="font-serif text-xl leading-snug font-semibold">{seed.title}</p>
            <p className="mt-1 text-rail-soft">
              {authorLine(seed)}
              {seed.year && `, ${seed.year}`}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {[...seed.keywords, ...seed.methods].map((t) => (
                <span key={t} className="rounded-md bg-rail-hover px-2 py-0.5 text-sm">
                  {t}
                </span>
              ))}
            </div>
          </div>

          {related.length === 0 ? (
            <Panel className="mt-4">
              <EmptyState
                icon={Network}
                title="No connections found"
                description="No other saved paper has enough title, keyword or method overlap. You can save papers from the online results above."
              />
            </Panel>
          ) : (
            /* The thread: each match hangs from the starting paper. */
            <ol className="ml-4 border-l-2 border-line-strong pt-4 sm:ml-8">
              {related.map(({ paper, sharedKeywords, sharedMethods, sharedTitleTerms, score }) => (
                <li key={paper.id} className="relative pb-4 pl-5 sm:pl-8">
                  <span aria-hidden className="absolute top-8 left-0 h-0.5 w-5 bg-line-strong sm:w-8" />
                  <Panel className="overflow-hidden" aria-label={paper.title}>
                    <div
                      className="border-l-4 p-4 sm:p-5"
                      style={{ borderColor: shadeFor(collections, paper.collectionId) }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <CollectionLabel collections={collections} id={paper.collectionId} />
                        <span className="text-sm text-ink-faint">
                          {Math.round(score * 100)}% term overlap
                        </span>
                      </div>
                      <h2 className="mt-2 text-lg leading-snug font-semibold">
                        <a href={href('reader', paper.id)} className="hover:text-accent">
                          {paper.title}
                        </a>
                      </h2>
                      <p className="text-sm text-ink-soft">
                        {authorLine(paper)}
                        {paper.year && `, ${paper.year}`}
                      </p>
                      <p className="mt-3 flex flex-wrap items-center gap-1.5 text-sm text-ink-faint">
                        Shares
                        {[...new Set([...sharedKeywords, ...sharedMethods, ...sharedTitleTerms])].map((t) => (
                          <Tag key={t} className="bg-marker-soft text-ink">
                            {t}
                          </Tag>
                        ))}
                      </p>
                      <Button
                        size="sm"
                        icon={Columns3}
                        className="mt-3"
                        onClick={() => {
                          setComparison([seed.id, paper.id])
                          navigate('compare')
                        }}
                      >
                        Compare with starting paper
                      </Button>
                    </div>
                  </Panel>
                </li>
              ))}
              <li className="pl-5 text-sm text-ink-faint sm:pl-8">
                {plural(related.length, 'connected paper')}
              </li>
            </ol>
          )}
        </>
      )}
    </Page>
  )
}
