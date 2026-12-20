import { Download, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { SourceCard } from '../components/assistant/SourceCard'
import { Button, LinkButton } from '../components/ui/Button'
import { Input, Select } from '../components/ui/Field'
import { Page, PageHeader } from '../components/ui/Page'
import { Panel, TextLink } from '../components/ui/Panel'
import { Segmented } from '../components/ui/Segmented'
import { useData } from '../hooks/useData'
import { href } from '../hooks/useRouter'
import { dataStore } from '../services'
import { answerFromEvidence } from '../services/assistantService'
import { formatCitation } from '../services/citationFormatter'
import { authorLine } from '../services/format'
import { doiUrl, paperFromOnline, searchOnlinePapers, type OnlinePaper } from '../services/onlinePapers'
import { platform } from '../services/platform'
import {
  compareDesigns,
  evidenceFields,
  findResearchGaps,
  gapEvidenceToReview,
  literatureDraft,
  reviewPapers,
  type Evidence,
  type PaperReview,
  type ResearchGap,
} from '../services/researchLens'
import { createWordDocument, type WordParagraph } from '../services/wordDocuments'

const workspaceKey = 'citescholora.research-workspace'
const tabs = [
  { value: 'discover', label: 'Discover' },
  { value: 'matrix', label: 'Literature matrix' },
  { value: 'gaps', label: 'Gaps and ideas' },
  { value: 'review', label: 'Review and report' },
] as const
type WorkspaceTab = (typeof tabs)[number]['value']
type Assessment = 'open' | 'addressed' | 'unclear'

interface Workspace {
  topic: string
  ids: string[]
  reviews: PaperReview[]
  reviewedAt?: string
  assessments: Record<string, Assessment>
  synthesis?: { text: string; sources: Evidence[]; evidenceSummary?: boolean }
}

function loadWorkspace(): Workspace {
  const empty: Workspace = { topic: '', ids: [], reviews: [], assessments: {} }
  try {
    return { ...empty, ...JSON.parse(localStorage.getItem(workspaceKey) ?? '{}') }
  } catch {
    return empty
  }
}

function Sources({ evidence }: { evidence: Evidence[] }) {
  return (
    <div className="space-y-2">
      {evidence.map((source, index) => (
        <SourceCard key={`${source.paperId}-${source.page}-${index}`} source={source} index={index + 1} />
      ))}
    </div>
  )
}

export function ResearchWorkspacePage({ initialTab = 'discover' }: { initialTab?: WorkspaceTab }) {
  const { papers, annotations, conversations, activity } = useData()
  const [workspace, setWorkspace] = useState(loadWorkspace)
  const [tab, setTab] = useState<WorkspaceTab>(initialTab)
  const [recommendations, setRecommendations] = useState<OnlinePaper[]>([])
  const [searching, setSearching] = useState(false)
  const [recommendationError, setRecommendationError] = useState('')
  const [recommendationAttempt, setRecommendationAttempt] = useState(0)
  const [progress, setProgress] = useState('')
  const [writing, setWriting] = useState(false)
  const [error, setError] = useState('')
  const [busyDoi, setBusyDoi] = useState<string | null>(null)
  const recommendationsRequest = useRef<AbortController | null>(null)
  const analysisRequest = useRef<AbortController | null>(null)
  const synthesisRequest = useRef<AbortController | null>(null)
  useEffect(
    () => () => {
      recommendationsRequest.current?.abort()
      analysisRequest.current?.abort()
      synthesisRequest.current?.abort()
    },
    [],
  )
  useEffect(() => {
    try {
      localStorage.setItem(workspaceKey, JSON.stringify(workspace))
    } catch {}
  }, [workspace])
  useEffect(() => {
    const topic = workspace.topic.trim()
    setRecommendationError('')
    if (!topic) {
      setRecommendations([])
      setSearching(false)
      return
    }
    const request = new AbortController()
    recommendationsRequest.current = request
    setSearching(true)
    const delay = window.setTimeout(() => {
      void searchOnlinePapers(topic, request.signal)
        .then(
          ({ papers: results }) => {
            if (!request.signal.aborted) setRecommendations(results.slice(0, 8))
          },
          () => {
            if (!request.signal.aborted)
              setRecommendationError('Could not load recommendations from Crossref.')
          },
        )
        .finally(() => {
          if (!request.signal.aborted) setSearching(false)
        })
    }, 700)
    return () => {
      window.clearTimeout(delay)
      request.abort()
    }
  }, [workspace.topic, recommendationAttempt])

  const pdfs = papers.filter((paper) => paper.source.kind === 'imported')
  const selected = pdfs.filter((paper) => workspace.ids.includes(paper.id))
  const reviews = workspace.reviews.filter((review) => selected.some((paper) => paper.id === review.paperId))
  const gaps = findResearchGaps(reviews)
  const designs = compareDesigns(reviews)
  const draft = literatureDraft(reviews, selected)
  const stale = selected.some((paper) => !reviews.some((review) => review.paperId === paper.id))
  const choose = (id: string) =>
    setWorkspace((current) => ({
      ...current,
      ids: current.ids.includes(id) ? current.ids.filter((item) => item !== id) : [...current.ids, id],
      assessments: {},
      synthesis: undefined,
    }))

  const savePaper = async (paper: OnlinePaper) => {
    setBusyDoi(paper.doi)
    try {
      await dataStore.papers.add(paperFromOnline(paper))
    } catch {
      setError('The recommended paper could not be saved.')
    } finally {
      setBusyDoi(null)
    }
  }

  const analyze = async () => {
    if (!selected.length || progress) return
    const request = new AbortController()
    analysisRequest.current = request
    setProgress('Reading selected PDFs…')
    try {
      const result = await reviewPapers(selected, request.signal, setProgress)
      request.signal.throwIfAborted()
      setWorkspace((current) => ({
        ...current,
        reviews: result,
        reviewedAt: new Date().toISOString(),
        assessments: {},
        synthesis: undefined,
      }))
      setTab('matrix')
    } catch {
      if (!request.signal.aborted) setError('The selected papers could not be analyzed.')
    } finally {
      setProgress('')
    }
  }

  const synthesize = async () => {
    const groups = reviews
      .map((review) => [
        ...(review.evidence.Findings ?? []),
        ...(review.evidence.Methods ?? []),
        ...(review.evidence.Limitations ?? []),
      ])
      .filter((sources) => sources.length)
    if (groups.length < 2) return
    const excerpts = [...groups.map(([first]) => first), ...groups.flatMap((group) => group.slice(1))].slice(
      0,
      12,
    )
    const passages = new Map(
      excerpts.map((evidence, index) => [`p${index + 1}`, { ...evidence, text: evidence.quote }]),
    )
    const controller = new AbortController()
    synthesisRequest.current = controller
    setWriting(true)
    setError('')
    try {
      const reply = await answerFromEvidence(
        'Compare the findings or methods across these studies in a literature review paragraph. Identify one supported agreement or difference, and cite at least two distinct studies. Report only what these excerpts support.',
        passages,
        controller.signal,
        undefined,
        true,
      )
      if (reply.status === 'unavailable') throw new Error(reply.reason)
      const sources = reply.sources.filter((source): source is Evidence => Boolean(source.quote))
      if (new Set(sources.map((source) => source.paperId)).size < 2)
        throw new Error(
          'The model did not return page evidence from at least two papers. The cited review draft is still available.',
        )
      setWorkspace((current) => ({
        ...current,
        synthesis: { text: reply.text, sources, evidenceSummary: reply.evidenceSummary },
      }))
    } catch (error) {
      if (!controller.signal.aborted)
        setError(error instanceof Error ? error.message : 'Could not generate a cited synthesis.')
    } finally {
      setWriting(false)
    }
  }

  const download = async () => {
    const paragraphs: WordParagraph[] = [
      { text: workspace.topic.trim() || 'Literature review', style: 'Title' },
      ...draft,
    ]
    if (workspace.synthesis) {
      paragraphs.push(
        {
          text: workspace.synthesis.evidenceSummary ? 'Comparative evidence summary' : 'AI synthesis',
          style: 'Heading1',
        },
        { text: workspace.synthesis.text },
      )
      workspace.synthesis.sources.forEach((source, index) => {
        const paper = selected.find((item) => item.id === source.paperId)
        paragraphs.push({
          text: `[${index + 1}] ${paper?.title || 'Source'}, PDF p. ${source.page}. “${source.quote}”`,
        })
      })
    }
    if (gaps.length) {
      paragraphs.push({ text: 'Candidate gaps and proposed studies', style: 'Heading1' })
      for (const gap of gaps) {
        paragraphs.push({ text: gap.title, style: 'Heading1' }, { text: `${gap.question}\n${gap.design}` })
        for (const source of gap.evidence) {
          const paper = selected.find((item) => item.id === source.paperId)
          paragraphs.push({ text: `“${source.quote}” (${paper?.title}, PDF p. ${source.page})` })
        }
      }
    }
    const sources = selected.filter((paper) =>
      reviews.some((review) => review.paperId === paper.id && Object.keys(review.evidence).length),
    )
    paragraphs.push(
      { text: 'References', style: 'Heading1' },
      ...sources.map((paper) => ({ text: formatCitation(paper, 'apa'), style: 'Reference' as const })),
    )
    try {
      platform.saveFile('research-lens-report.docx', await createWordDocument(paragraphs, sources))
    } catch {
      setError('The Word report could not be created.')
    }
  }

  return (
    <Page className="max-w-[1120px]">
      <PageHeader
        title="ResearchLens AI"
        description="Build a research workspace around a topic and trace your review back to the original PDF pages."
        actions={<LinkButton href={href('upload')}>Upload PDFs</LinkButton>}
      />
      <label className="mb-5 block max-w-2xl">
        <span className="mb-1 block font-semibold">Research topic</span>
        <Input
          value={workspace.topic}
          maxLength={240}
          placeholder="e.g. Retrieval practice and long-term retention"
          onChange={(event) => {
            setRecommendations([])
            setWorkspace((current) => ({ ...current, topic: event.target.value }))
          }}
        />
      </label>
      <Segmented
        label="Research workspace views"
        options={[...tabs]}
        value={tab}
        onChange={setTab}
        className="flex flex-wrap"
      />
      {error && (
        <p className="mt-3 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      {tab === 'discover' && (
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <Panel className="space-y-3 p-4">
            <h2 className="text-lg font-semibold">Recommended papers</h2>
            {searching && <p role="status">Searching Crossref…</p>}
            {!workspace.topic.trim() && (
              <p className="text-sm text-ink-soft">Enter a topic to get recommendations.</p>
            )}
            {!searching && workspace.topic.trim() && !recommendations.length && (
              <div className="space-y-2">
                <p role={recommendationError ? 'alert' : undefined} className="text-sm text-ink-soft">
                  {recommendationError || 'No papers found for this topic. Try a broader search.'}
                </p>
                {recommendationError && (
                  <Button size="sm" onClick={() => setRecommendationAttempt((attempt) => attempt + 1)}>
                    Retry recommendations
                  </Button>
                )}
              </div>
            )}
            <ul className="divide-y divide-line">
              {recommendations.map((paper) => {
                const existing = papers.find((item) => item.doi?.toLowerCase() === paper.doi.toLowerCase())
                return (
                  <li key={paper.doi} className="space-y-2 py-3">
                    <p className="font-semibold">{paper.title}</p>
                    <p className="text-sm text-ink-soft">
                      {authorLine(paper)}
                      {paper.year ? `, ${paper.year}` : ''}
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <TextLink href={doiUrl(paper.doi)} target="_blank" rel="noopener noreferrer">
                        Publisher
                      </TextLink>
                      {existing ? (
                        <TextLink href={href('reader', existing.id)}>Open saved paper</TextLink>
                      ) : (
                        <Button size="sm" disabled={busyDoi !== null} onClick={() => void savePaper(paper)}>
                          Save to library
                        </Button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          </Panel>
          <Panel className="space-y-3 self-start p-4">
            <h2 className="text-lg font-semibold">Papers in this workspace</h2>
            <p className="text-sm text-ink-soft">
              Select up to six attached PDFs for evidence analysis and chat.
            </p>
            {pdfs.length === 0 && <LinkButton href={href('upload')}>Upload a PDF to begin</LinkButton>}
            <ul className="max-h-80 divide-y divide-line overflow-y-auto">
              {pdfs.map((paper) => (
                <li key={paper.id}>
                  <label className="flex items-start gap-2 py-2">
                    <input
                      type="checkbox"
                      checked={workspace.ids.includes(paper.id)}
                      disabled={
                        Boolean(progress) ||
                        writing ||
                        (selected.length >= 6 && !workspace.ids.includes(paper.id))
                      }
                      onChange={() => choose(paper.id)}
                    />
                    <span>{paper.title}</span>
                  </label>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                disabled={!selected.length || Boolean(progress) || writing}
                onClick={() => void analyze()}
              >
                Analyze PDFs
              </Button>
              {selected.length > 0 && (
                <LinkButton href={href('assistant', `scope:${selected.map((paper) => paper.id).join(',')}`)}>
                  Chat with selected papers
                </LinkButton>
              )}
            </div>
            {progress && (
              <p role="status" className="text-sm">
                {progress}{' '}
                <button
                  type="button"
                  className="text-accent"
                  onClick={() => analysisRequest.current?.abort()}
                >
                  Cancel
                </button>
              </p>
            )}
            <h3 className="border-t border-line pt-3 font-semibold">Workspace progress</h3>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt>PDFs analyzed</dt>
                <dd>
                  {reviews.filter((review) => !review.error).length} of {selected.length}
                </dd>
              </div>
              <div>
                <dt>Reported limitations</dt>
                <dd>
                  {reviews.reduce((count, review) => count + (review.evidence.Limitations?.length ?? 0), 0)}
                </dd>
              </div>
              <div>
                <dt>Gaps checked</dt>
                <dd>
                  {gaps.filter((gap) => workspace.assessments[gap.id]).length} of {gaps.length}
                </dd>
              </div>
              <div>
                <dt>Notes and highlights</dt>
                <dd>
                  {annotations.filter((note) => selected.some((paper) => paper.id === note.paperId)).length}
                </dd>
              </div>
              <div>
                <dt>Cited chat replies</dt>
                <dd>
                  {
                    conversations
                      .flatMap((chat) => chat.messages)
                      .filter((message) =>
                        message.sources.some((source) =>
                          selected.some((paper) => paper.id === source.paperId),
                        ),
                      ).length
                  }
                </dd>
              </div>
              <div>
                <dt>Library pages visited</dt>
                <dd>{activity.reduce((sum, day) => sum + day.pagesRead, 0)}</dd>
              </div>
            </dl>
            {reviews.length > 0 && (
              <div className="space-y-2 border-t border-line pt-3">
                <h3 className="font-semibold">Page evidence coverage</h3>
                {evidenceFields.map((field) => {
                  const covered = reviews.filter((review) => review.evidence[field]?.length).length
                  return (
                    <div className="grid grid-cols-[6.5rem_1fr_3rem] items-center gap-2 text-sm" key={field}>
                      <span>{field}</span>
                      <meter
                        className="w-full"
                        min={0}
                        max={reviews.length}
                        value={covered}
                        aria-label={`${field} coverage`}
                      />
                      <span>
                        {covered}/{reviews.length}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </Panel>
        </div>
      )}
      {tab !== 'discover' && (
        <div className="mt-5 space-y-4">
          {stale && (
            <p className="text-sm text-ink-soft">Analyze the newly selected PDFs to include them here.</p>
          )}
          {!reviews.length && <Button onClick={() => setTab('discover')}>Choose PDFs and analyze</Button>}
          {reviews
            .filter((review) => review.error)
            .map((review) => (
              <p className="text-sm text-danger" key={review.paperId}>
                {review.error}
              </p>
            ))}
          {tab === 'matrix' && reviews.length > 0 && (
            <>
              <Panel className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left">
                  <thead>
                    <tr>
                      <th className="p-3">Paper</th>
                      {evidenceFields.map((field) => (
                        <th key={field} scope="col" className="p-3">
                          {field}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {reviews.map((review) => (
                      <tr key={review.paperId} className="border-t border-line align-top">
                        <th scope="row" className="w-48 p-3">
                          <TextLink href={href('reader', review.paperId)}>
                            {selected.find((paper) => paper.id === review.paperId)?.title}
                          </TextLink>
                        </th>
                        {evidenceFields.map((field) => (
                          <td key={field} className="min-w-44 p-3">
                            {review.evidence[field]?.length ? (
                              <Sources evidence={review.evidence[field].slice(0, 1)} />
                            ) : (
                              <span className="text-sm text-ink-faint">No explicit passage found</span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>
              <Panel className="space-y-3 p-4">
                <h2 className="text-lg font-semibold">Similarities and differences</h2>
                {!designs.length && (
                  <p className="text-sm">No study designs were identified in the extracted methods.</p>
                )}
                {designs.map(({ design, evidence }) => (
                  <div key={design} className="space-y-2">
                    <h3 className="font-semibold">
                      {design} · {evidence.length > 1 ? 'Shared across papers' : 'Identified in one paper'}
                    </h3>
                    <Sources evidence={evidence} />
                  </div>
                ))}
              </Panel>
            </>
          )}
          {tab === 'gaps' &&
            reviews.length > 0 &&
            (gaps.length ? (
              gaps.map((gap) => (
                <GapPanel
                  key={`${workspace.reviewedAt}-${gap.id}`}
                  gap={gap}
                  reviews={reviews}
                  topic={workspace.topic}
                  assessment={workspace.assessments[gap.id]}
                  onAssessment={(value) =>
                    setWorkspace((current) => ({
                      ...current,
                      assessments: { ...current.assessments, [gap.id]: value },
                    }))
                  }
                />
              ))
            ) : (
              <p>
                No explicit limitation was found in the analyzed PDFs. Add more papers or check their
                discussion sections.
              </p>
            ))}
          {tab === 'review' && reviews.length > 0 && (
            <Panel className="space-y-3 p-4">
              <div className="flex flex-wrap justify-between gap-2">
                <h2 className="text-lg font-semibold">Evidence-based literature review draft</h2>
                <div className="flex flex-wrap gap-2">
                  <Button
                    disabled={
                      writing ||
                      Boolean(progress) ||
                      reviews.filter((review) =>
                        evidenceFields.slice(1).some((field) => review.evidence[field]?.length),
                      ).length < 2
                    }
                    onClick={() => void synthesize()}
                  >
                    {writing ? 'Writing synthesis…' : 'Generate cited AI synthesis'}
                  </Button>
                  <Button
                    icon={Download}
                    disabled={!draft.length && !gaps.length}
                    onClick={() => void download()}
                  >
                    Export Word report
                  </Button>
                </div>
              </div>
              {workspace.synthesis && (
                <div className="mb-3 space-y-2 rounded-control bg-sunken p-3">
                  <h3 className="font-semibold">
                    {workspace.synthesis.evidenceSummary ? 'Comparative evidence summary' : 'AI synthesis'}
                  </h3>
                  <p className="whitespace-pre-wrap">{workspace.synthesis.text}</p>
                  <Sources evidence={workspace.synthesis.sources} />
                </div>
              )}
              {!draft.length && <p>No methods, findings or limitations were extracted for the draft.</p>}
              {draft.map(({ text, style, sources }, index) =>
                style === 'Heading1' ? (
                  <h3 className="pt-3 font-semibold" key={index}>
                    {String(text)}
                  </h3>
                ) : (
                  <div key={index} className="space-y-2">
                    <p className="text-ink-soft">{String(text)}</p>
                    {sources && <Sources evidence={sources} />}
                  </div>
                ),
              )}
            </Panel>
          )}
        </div>
      )}
    </Page>
  )
}

function GapPanel({
  gap,
  reviews,
  topic,
  assessment,
  onAssessment,
}: {
  gap: ResearchGap
  reviews: PaperReview[]
  topic: string
  assessment?: Assessment
  onAssessment: (value: Assessment) => void
}) {
  const [checking, setChecking] = useState(false)
  const [matches, setMatches] = useState<OnlinePaper[] | null>(null)
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])
  const independentEvidence = gapEvidenceToReview(gap, reviews)
  const check = async () => {
    const request = new AbortController()
    active.current = request
    const terms = [topic.trim() || gap.evidence[0].quote.slice(0, 150), gap.searchTerms]
      .filter(Boolean)
      .join(' ')
    setQuery(terms)
    setChecking(true)
    setError('')
    setMatches(null)
    try {
      const { papers } = await searchOnlinePapers(terms, request.signal)
      if (!request.signal.aborted) setMatches(papers.slice(0, 5))
    } catch {
      if (!request.signal.aborted) setError('Could not search for prior work.')
    } finally {
      if (!request.signal.aborted) setChecking(false)
    }
  }
  return (
    <Panel className="space-y-3 p-4">
      <h2 className="text-lg font-semibold">{gap.title}</h2>
      <p>{gap.question}</p>
      <Sources evidence={gap.evidence} />
      <h3 className="font-semibold">Proposed study</h3>
      <p className="text-ink-soft">{gap.design}</p>
      <LinkButton
        size="sm"
        href={href(
          'proposal',
          JSON.stringify({ topic: topic.trim() || gap.title, question: gap.question, method: gap.design }),
        )}
      >
        Develop in proposal
      </LinkButton>
      <h3 className="font-semibold">Check against existing research</h3>
      {independentEvidence.length > 0 ? (
        <Sources evidence={independentEvidence} />
      ) : (
        <p className="text-sm text-ink-soft">
          No matching methods or findings were found in the other analyzed PDFs.
        </p>
      )}
      <Button icon={Search} disabled={checking} onClick={() => void check()}>
        {checking ? 'Searching…' : 'Search prior literature'}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {matches && (
        <div className="space-y-2 text-sm">
          <p>Crossref leads for “{query}”. Open the papers to check whether they address this question.</p>
          {matches.length ? (
            <ul className="list-disc space-y-1 pl-5">
              {matches.map((paper) => (
                <li key={paper.doi}>
                  <TextLink href={doiUrl(paper.doi)} target="_blank" rel="noopener noreferrer">
                    {paper.title}
                  </TextLink>
                </li>
              ))}
            </ul>
          ) : (
            <p>No records returned for this query. The gap remains unconfirmed.</p>
          )}
        </div>
      )}
      <Select
        label="Your validation assessment"
        value={assessment ?? ''}
        onChange={(event) => onAssessment(event.target.value as Assessment)}
      >
        <option value="" disabled>
          Unreviewed
        </option>
        <option value="open">Still open in the evidence reviewed</option>
        <option value="addressed">Addressed by existing research</option>
        <option value="unclear">More evidence needed</option>
      </Select>
    </Panel>
  )
}
