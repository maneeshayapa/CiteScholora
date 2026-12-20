import { Download, Search, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '../components/ui/Button'
import { Input, Select } from '../components/ui/Field'
import { Page, PageHeader } from '../components/ui/Page'
import { Panel, TextLink } from '../components/ui/Panel'
import { suggestProposalSection, warmResearchAssistant } from '../services/assistantService'
import { formatCitation } from '../services/citationFormatter'
import { authorLine } from '../services/format'
import { doiUrl, paperFromOnline, searchOnlinePapers, type OnlinePaper } from '../services/onlinePapers'
import { platform } from '../services/platform'
import { createWordDocument, type WordParagraph } from '../services/wordDocuments'

const sections = [
  { name: 'Background', hint: 'Explain the problem and why it matters.' },
  { name: 'Research question', hint: 'State a question that can be answered with your planned study.' },
  { name: 'Objectives', hint: 'List what the study will examine or measure.' },
  { name: 'Literature review', hint: 'Summarize what the selected papers establish after reading them.' },
  { name: 'Methodology', hint: 'Describe the study design, sample, data collection and analysis.' },
  { name: 'Ethics and limitations', hint: 'Describe consent, privacy and likely study constraints.' },
  { name: 'Timeline', hint: 'Set out the proposed stages and dates.' },
] as const
type Section = (typeof sections)[number]['name']
const draftKey = 'citescholora.proposal'

interface Proposal {
  topic: string
  notes: string
  sections: Partial<Record<Section, string>>
  references: OnlinePaper[]
}

function loadDraft(): Proposal {
  const empty: Proposal = { topic: '', notes: '', sections: {}, references: [] }
  try {
    return { ...empty, ...JSON.parse(localStorage.getItem(draftKey) ?? '{}') }
  } catch {
    return empty
  }
}

function readIdea(input?: string | null) {
  try {
    const { topic, question, method } = JSON.parse(input ?? '{}')
    if ([topic, question, method].every((value) => typeof value === 'string' && value.length <= 500))
      return { topic: topic as string, question: question as string, method: method as string }
  } catch {}
  return null
}

export function ProposalPage({ idea }: { idea?: string | null } = {}) {
  const [draft, setDraft] = useState(loadDraft)
  const [suggestedIdea, setSuggestedIdea] = useState(() => readIdea(idea))
  const [results, setResults] = useState<OnlinePaper[]>([])
  const [searched, setSearched] = useState('')
  const [section, setSection] = useState<Section>('Research question')
  const [suggestion, setSuggestion] = useState<{ section: Section; text: string } | null>(null)
  const [searching, setSearching] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [draftError, setDraftError] = useState('')
  const [wordingEstimate, setWordingEstimate] = useState('')
  const [editingSuggestion, setEditingSuggestion] = useState(false)
  const [sectionAction, setSectionAction] = useState<Section | null>(null)
  const [sectionEstimate, setSectionEstimate] = useState<{ section: Section; text: string } | null>(null)
  const searchRequest = useRef<AbortController | null>(null)
  const aiRequest = useRef<AbortController | null>(null)
  useEffect(() => {
    warmResearchAssistant()
    return () => {
      searchRequest.current?.abort()
      aiRequest.current?.abort()
    }
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(draftKey, JSON.stringify(draft))
    } catch {}
  }, [draft])

  const findPapers = async () => {
    const topic = draft.topic.trim()
    if (!topic) return
    setSearching(true)
    setSearchError('')
    setResults([])
    setSearched(topic)
    const controller = new AbortController()
    searchRequest.current = controller
    try {
      const response = await searchOnlinePapers(topic, controller.signal)
      if (!controller.signal.aborted) setResults(response.papers)
    } catch {
      if (!controller.signal.aborted)
        setSearchError('Could not search Crossref. Check your connection and try again.')
    } finally {
      if (!controller.signal.aborted) setSearching(false)
    }
  }

  const generate = async () => {
    const topic = draft.topic.trim()
    if (!topic || generating) return
    const controller = new AbortController()
    aiRequest.current = controller
    setGenerating(true)
    setDraftError('')
    setSuggestion(null)
    try {
      const text = await suggestProposalSection(
        {
          topic,
          section,
          notes: draft.notes.trim(),
          titles: draft.references.slice(0, 6).map((paper) => paper.title.slice(0, 240)),
        },
        controller.signal,
      )
      if (!controller.signal.aborted) setSuggestion({ section, text })
    } catch (error) {
      if (!controller.signal.aborted)
        setDraftError(error instanceof Error ? error.message : 'AI suggestions are unavailable.')
    } finally {
      if (!controller.signal.aborted) setGenerating(false)
    }
  }

  const toggleReference = (paper: OnlinePaper) =>
    setDraft((current) => ({
      ...current,
      references: current.references.some((p) => p.doi === paper.doi)
        ? current.references.filter((p) => p.doi !== paper.doi)
        : [...current.references, paper],
    }))

  const reviseSuggestion = async (action: 'humanize' | 'estimate') => {
    if (!suggestion || editingSuggestion) return
    setEditingSuggestion(true)
    setDraftError('')
    setWordingEstimate('')
    const controller = new AbortController()
    aiRequest.current = controller
    try {
      const text = await suggestProposalSection({ action, text: suggestion.text }, controller.signal)
      if (controller.signal.aborted) return
      if (action === 'estimate') setWordingEstimate(text)
      else setSuggestion({ ...suggestion, text })
    } catch (error) {
      if (!controller.signal.aborted)
        setDraftError(error instanceof Error ? error.message : 'The request could not be completed.')
    } finally {
      if (!controller.signal.aborted) setEditingSuggestion(false)
    }
  }

  const reviseDraftSection = async (name: Section, action: 'humanize' | 'estimate') => {
    const text = draft.sections[name]?.trim()
    if (!text || sectionAction) return
    setSectionAction(name)
    setDraftError('')
    setSectionEstimate(null)
    const controller = new AbortController()
    aiRequest.current?.abort()
    aiRequest.current = controller
    try {
      const result = await suggestProposalSection({ action, text }, controller.signal)
      if (controller.signal.aborted) return
      if (action === 'estimate') setSectionEstimate({ section: name, text: result })
      else setDraft((current) => ({
        ...current,
        sections: { ...current.sections, [name]: result },
      }))
    } catch (error) {
      if (!controller.signal.aborted)
        setDraftError(error instanceof Error ? error.message : 'The request could not be completed.')
    } finally {
      if (!controller.signal.aborted) setSectionAction(null)
    }
  }

  const download = async () => {
    setDraftError('')
    try {
      const paragraphs: WordParagraph[] = [{ text: draft.topic.trim(), style: 'Title' }]
      for (const { name } of sections) {
        paragraphs.push({ text: name, style: 'Heading1' })
        paragraphs.push({ text: draft.sections[name]?.trim() || '' })
      }
      if (draft.references.length) {
        paragraphs.push({ text: 'Selected references', style: 'Heading1' })
        const references = [...draft.references].sort((a, b) =>
          (a.authors[0]?.family || a.title).localeCompare(b.authors[0]?.family || b.title),
        )
        for (const paper of references) {
          paragraphs.push({
            text: formatCitation({ ...paperFromOnline(paper), id: paper.doi }, 'apa'),
            style: 'Reference',
          })
        }
      }
      platform.saveFile('research-proposal.docx', await createWordDocument(paragraphs, draft.references))
    } catch {
      setDraftError('The Word document could not be created. Try downloading it again.')
    }
  }

  return (
    <Page className="max-w-[1100px]">
      <PageHeader
        title="Research proposal"
        description="Find related papers, develop your proposal and export an editable Word document."
        actions={
          <Button
            icon={Download}
            variant="primary"
            disabled={!draft.topic.trim()}
            onClick={() => void download()}
          >
            Download Word proposal
          </Button>
        }
      />
      {suggestedIdea && (
        <Panel className="mb-4 space-y-2 p-4">
          <p className="font-semibold">Research idea from your workspace</p>
          <p className="text-sm">{suggestedIdea.question}</p>
          <Button
            size="sm"
            onClick={() => {
              setDraft((current) => ({
                ...current,
                topic: current.topic.trim() ? current.topic : suggestedIdea.topic,
                sections: {
                  ...current.sections,
                  'Research question': [current.sections['Research question'], suggestedIdea.question]
                    .filter(Boolean)
                    .join('\n\n'),
                  Methodology: [current.sections.Methodology, suggestedIdea.method]
                    .filter(Boolean)
                    .join('\n\n'),
                },
              }))
              setSuggestedIdea(null)
            }}
          >
            Add idea to draft
          </Button>
        </Panel>
      )}
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          void findPapers()
        }}
      >
        <Input
          aria-label="Research topic"
          placeholder="Enter your research topic"
          value={draft.topic}
          maxLength={240}
          onChange={(event) => setDraft((current) => ({ ...current, topic: event.target.value }))}
        />
        <Button type="submit" icon={Search} disabled={searching || !draft.topic.trim()}>
          {searching ? 'Searching…' : 'Find related papers'}
        </Button>
      </form>
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        <Panel className="self-start p-4 sm:p-5">
          <h2 className="text-lg font-semibold">Related papers</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Select the papers you want in the proposal’s reference list.
          </p>
          {searchError && (
            <p role="alert" className="mt-3 text-sm text-danger">
              {searchError}
            </p>
          )}
          {searched && <p className="mt-3 text-sm text-ink-faint">Search for “{searched}”</p>}
          {!searching && searched && !results.length && !searchError && (
            <p className="mt-2 text-sm">No papers found. Try a narrower topic.</p>
          )}
          <ul className="mt-2 divide-y divide-line">
            {[...new Map([...draft.references, ...results].map((paper) => [paper.doi, paper])).values()].map(
              (paper) => (
                <li key={paper.doi} className="py-3">
                  <label className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={draft.references.some((reference) => reference.doi === paper.doi)}
                      onChange={() => toggleReference(paper)}
                    />
                    <span className="min-w-0">
                      <span className="block font-semibold">{paper.title}</span>
                      <span className="text-sm text-ink-soft">
                        {[authorLine(paper), paper.year].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                  </label>
                  <TextLink
                    className="ml-5"
                    href={doiUrl(paper.doi)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Publisher page
                  </TextLink>
                </li>
              ),
            )}
          </ul>
        </Panel>
        <Panel className="space-y-5 p-4 sm:p-5">
          <div className="space-y-3 border-b border-line pb-5">
            <h2 className="text-lg font-semibold">AI drafting help</h2>
            <Input
              aria-label="Study context for AI"
              placeholder="Optional: population, location or planned method"
              maxLength={1600}
              value={draft.notes}
              onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Select
                label="Section to draft"
                value={section}
                onChange={(event) => setSection(event.target.value as Section)}
              >
                {sections.map(({ name }) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </Select>
              <Button
                icon={Sparkles}
                disabled={!draft.topic.trim() || generating}
                onClick={() => void generate()}
              >
                {generating ? 'Generating…' : 'Suggest section'}
              </Button>
            </div>
            {draftError && (
              <p role="alert" className="text-sm text-danger">
                {draftError}
              </p>
            )}
            {suggestion && (
              <div className="space-y-2 rounded-control bg-sunken p-3">
                <p className="font-semibold">{suggestion.section} suggestion</p>
                <p className="whitespace-pre-wrap text-sm">{suggestion.text}</p>
                <div className="flex flex-wrap gap-2">
                <Button size="sm" disabled={editingSuggestion} onClick={() => void reviseSuggestion('humanize')}>
                  {editingSuggestion ? 'Working…' : 'Make wording more natural'}
                </Button>
                <Button size="sm" disabled={editingSuggestion} onClick={() => void reviseSuggestion('estimate')}>
                  Estimate AI-like wording
                </Button>
                </div>
                {wordingEstimate && <p className="text-sm text-ink-soft">{wordingEstimate} This is a rough style estimate, not an authorship detector.</p>}
                <Button
                  size="sm"
                  onClick={() => {
                    setDraft((current) => ({
                      ...current,
                      sections: {
                        ...current.sections,
                        [suggestion.section]: [current.sections[suggestion.section]?.trim(), suggestion.text]
                          .filter(Boolean)
                          .join('\n\n'),
                      },
                    }))
                    setSuggestion(null)
                  }}
                >
                  Add to draft
                </Button>
              </div>
            )}
          </div>
          {sections.map(({ name, hint }) => (
            <label key={name} className="block space-y-1">
              <span className="block font-semibold">{name}</span>
              <textarea
                rows={3}
                placeholder={hint}
                value={draft.sections[name] ?? ''}
                className="w-full resize-y rounded-control border border-line-strong bg-surface p-3"
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    sections: { ...current.sections, [name]: event.target.value },
                  }))
                }
              />
              {draft.sections[name]?.trim() && (
                <span className="flex flex-wrap gap-2">
                  <Button size="sm" disabled={sectionAction !== null} onClick={() => void reviseDraftSection(name, 'humanize')}>
                    {sectionAction === name ? 'Working…' : 'Make wording more natural'}
                  </Button>
                  <Button size="sm" disabled={sectionAction !== null} onClick={() => void reviseDraftSection(name, 'estimate')}>
                    Estimate AI-like wording
                  </Button>
                </span>
              )}
              {sectionEstimate?.section === name && (
                <p className="text-sm text-ink-soft">{sectionEstimate.text} This is a rough style estimate, not an authorship detector.</p>
              )}
            </label>
          ))}
        </Panel>
      </div>
    </Page>
  )
}
