import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { href } from '../../hooks/useRouter'
import { dataStore } from '../../services'
import { relatedSearchTopic } from '../../services/analysis'
import { authorLine } from '../../services/format'
import { doiUrl, paperFromOnline, searchOnlinePapers, type OnlinePaper } from '../../services/onlinePapers'
import type { Paper } from '../../types/domain'
import { Button, LinkButton } from '../ui/Button'
import { Input } from '../ui/Field'
import { Panel, TextLink } from '../ui/Panel'

interface Lookup {
  papers: OnlinePaper[]
  error: string
}

const titleKey = (title: string) => title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

export function OnlineRelatedPapers({ seed, library }: { seed?: Paper; library: Paper[] }) {
  const [draft, setDraft] = useState(() => (seed ? relatedSearchTopic(seed) : ''))
  const [search, setSearch] = useState(() => ({ topic: draft }))
  const [result, setResult] = useState<Lookup | null>(null)
  const [saving, setSaving] = useState<string | null>(null)
  const [saveError, setSaveError] = useState('')
  const seedDoi = seed?.doi?.toLowerCase()
  const seedTitle = seed ? titleKey(seed.title) : undefined
  useEffect(() => {
    if (!search.topic) return
    const controller = new AbortController()
    let active = true
    setResult(null)
    void searchOnlinePapers(search.topic, controller.signal).then(
      ({ papers }) => {
        if (active)
          setResult({
            papers: papers
              .filter((paper) => paper.doi.toLowerCase() !== seedDoi && titleKey(paper.title) !== seedTitle)
              .slice(0, 6),
            error: '',
          })
      },
      () => {
        if (active)
          setResult({
            papers: [],
            error: 'Could not load related papers from Crossref. Try searching again.',
          })
      },
    )
    return () => {
      active = false
      controller.abort()
    }
  }, [search, seedDoi, seedTitle])

  const save = async (paper: OnlinePaper) => {
    setSaving(paper.doi)
    setSaveError('')
    try {
      await dataStore.papers.add(paperFromOnline(paper))
    } catch {
      setSaveError('The paper could not be saved to your library.')
    } finally {
      setSaving(null)
    }
  }

  return (
    <Panel className="mt-5 space-y-3 p-5">
      <h2 className="text-lg font-semibold">Related papers online</h2>
      <form
        className="flex flex-wrap gap-2 sm:flex-nowrap"
        onSubmit={(event) => {
          event.preventDefault()
          if (draft.trim()) setSearch({ topic: draft.trim() })
        }}
      >
        <Input
          aria-label="Topic for related papers"
          value={draft}
          maxLength={240}
          placeholder="Enter a research topic or paper title"
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button type="submit" icon={Search} disabled={!draft.trim()}>
          Search Crossref
        </Button>
      </form>
      {!search.topic && (
        <p className="text-sm text-ink-soft">Enter a topic to find research related to your paper.</p>
      )}
      {search.topic && !result && (
        <p role="status" className="text-sm text-ink-soft">
          Finding related papers…
        </p>
      )}
      {result?.error && (
        <p role="alert" className="text-sm text-danger">
          {result.error}
        </p>
      )}
      {result && !result.error && !result.papers.length && (
        <p className="text-sm text-ink-soft">
          No related records found for “{search.topic}”. Try a broader topic.
        </p>
      )}
      {saveError && (
        <p role="alert" className="text-sm text-danger">
          {saveError}
        </p>
      )}
      {result && result.papers.length > 0 && (
        <ul aria-label="Online related papers" className="divide-y divide-line">
          {result.papers.map((paper) => {
            const saved = library.find(
              (candidate) => candidate.doi?.toLowerCase() === paper.doi.toLowerCase(),
            )
            return (
              <li key={paper.doi} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{paper.title}</p>
                  <p className="text-sm text-ink-soft">
                    {[authorLine(paper), paper.year, paper.venue].filter(Boolean).join(' · ')}
                  </p>
                  <TextLink href={doiUrl(paper.doi)} target="_blank" rel="noopener noreferrer">
                    Publisher page
                  </TextLink>
                </div>
                {saved ? (
                  <LinkButton size="sm" href={href('reader', saved.id)}>
                    Open saved paper
                  </LinkButton>
                ) : (
                  <Button size="sm" disabled={saving !== null} onClick={() => void save(paper)}>
                    {saving === paper.doi ? 'Saving…' : 'Save to library'}
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}
