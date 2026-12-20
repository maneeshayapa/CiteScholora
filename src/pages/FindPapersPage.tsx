import { ExternalLink, Search, SearchX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button, LinkButton } from '../components/ui/Button'
import { EmptyState, LoadingRows } from '../components/ui/Feedback'
import { Input } from '../components/ui/Field'
import { Page, PageHeader } from '../components/ui/Page'
import { Panel, TextLink } from '../components/ui/Panel'
import { useData } from '../hooks/useData'
import { href } from '../hooks/useRouter'
import { dataStore } from '../services'
import { authorLine } from '../services/format'
import { doiUrl, paperFromOnline, searchOnlinePapers, type OnlinePaper } from '../services/onlinePapers'

export function FindPapersPage() {
  const { papers } = useData()
  const [draft, setDraft] = useState('')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<OnlinePaper[]>([])
  const [nextOffset, setNextOffset] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [addError, setAddError] = useState('')
  const [adding, setAdding] = useState<string | null>(null)
  const [justAdded, setJustAdded] = useState<Record<string, string>>({})
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])

  const search = async (text: string, offset = 0) => {
    if (!text) return
    request.current?.abort()
    const current = new AbortController()
    request.current = current
    setQuery(text)
    setBusy(true)
    setSearchError('')
    if (offset === 0) {
      setResults([])
      setNextOffset(null)
    }
    try {
      const page = await searchOnlinePapers(text, current.signal, offset)
      if (current.signal.aborted) return
      setResults((previous) => {
        const unique = new Map(previous.map((record) => [record.doi.toLowerCase(), record]))
        for (const record of page.papers) unique.set(record.doi.toLowerCase(), record)
        return [...unique.values()]
      })
      setNextOffset(page.nextOffset)
    } catch (error) {
      if (!current.signal.aborted)
        setSearchError(
          error instanceof Error && error.message.startsWith('Crossref')
            ? error.message
            : 'Could not reach Crossref. Check your connection and try again.',
        )
    } finally {
      if (!current.signal.aborted) setBusy(false)
    }
  }

  const add = async (result: OnlinePaper) => {
    setAdding(result.doi)
    setAddError('')
    try {
      const saved = await dataStore.papers.add(paperFromOnline(result))
      setJustAdded((previous) => ({ ...previous, [result.doi]: saved.id }))
    } catch {
      setAddError('The paper could not be saved. Try adding it again.')
    } finally {
      setAdding(null)
    }
  }

  return (
    <Page className="max-w-[940px]">
      <PageHeader
        title="Find papers online"
        description="Search Crossref by title, author, topic or DOI."
        actions={<LinkButton href={href('proposal')}>Plan a proposal</LinkButton>}
      />
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          void search(draft.trim())
        }}
      >
        <Input
          aria-label="Search online papers"
          placeholder="Title, author, topic or DOI"
          value={draft}
          maxLength={300}
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button type="submit" icon={Search} variant="primary" disabled={!draft.trim()}>
          Search
        </Button>
      </form>
      {searchError && (
        <p role="alert" className="mt-4 text-danger">
          {searchError}
        </p>
      )}
      {addError && (
        <p role="alert" className="mt-4 text-danger">
          {addError}
        </p>
      )}
      {busy && results.length === 0 && (
        <div className="mt-5">
          <LoadingRows />
        </div>
      )}
      {!busy && query && results.length === 0 && !searchError && (
        <EmptyState
          icon={SearchX}
          title="No papers found"
          description="Try fewer words, an author’s surname or the paper’s DOI."
        />
      )}
      {results.length > 0 && (
        <section className="mt-6 space-y-4" aria-label="Online search results">
          <p className="text-sm text-ink-soft">
            Save a reference to your library. Open the publisher page for the full text and attach a PDF if
            you have one.
          </p>
          <Panel>
            <ul className="divide-y divide-line">
              {results.map((result) => {
                const savedId =
                  papers.find((p) => p.doi?.toLowerCase() === result.doi.toLowerCase())?.id ??
                  justAdded[result.doi]
                return (
                  <li
                    key={result.doi}
                    className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:justify-between sm:p-5"
                  >
                    <div className="min-w-0">
                      <h2 className="font-serif text-lg font-semibold">{result.title}</h2>
                      <p className="mt-1 text-sm text-ink-soft">
                        {[authorLine(result), result.year, result.venue].filter(Boolean).join(' · ')}
                      </p>
                      <div className="mt-1 flex items-center gap-1.5 text-sm">
                        <TextLink href={doiUrl(result.doi)} target="_blank" rel="noopener noreferrer">
                          Publisher page
                        </TextLink>
                        <ExternalLink aria-hidden size={14} className="text-ink-faint" />
                      </div>
                    </div>
                    {savedId ? (
                      <LinkButton size="sm" href={href('reader', savedId)}>
                        Open saved paper
                      </LinkButton>
                    ) : (
                      <Button size="sm" onClick={() => void add(result)} disabled={adding !== null}>
                        {adding === result.doi ? 'Saving…' : 'Add to library'}
                      </Button>
                    )}
                  </li>
                )
              })}
            </ul>
          </Panel>
          {nextOffset !== null && (
            <Button disabled={busy} onClick={() => void search(query, nextOffset)}>
              {busy ? 'Loading…' : 'Load more papers'}
            </Button>
          )}
        </section>
      )}
    </Page>
  )
}
