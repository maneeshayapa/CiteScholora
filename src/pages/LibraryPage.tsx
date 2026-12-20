import { LayoutGrid, Library, List, Search, SearchX, Star, Upload } from 'lucide-react'
import { useState } from 'react'
import { PaperActions } from '../components/papers/PaperActions'
import { PaperCard, PaperRow } from '../components/papers/PaperItem'
import { shade } from '../components/papers/collectionColor'
import { Button, IconButton, LinkButton } from '../components/ui/Button'
import { FilterChip } from '../components/ui/Chip'
import { EmptyState } from '../components/ui/Feedback'
import { SearchInput, Select } from '../components/ui/Field'
import { Page, PageHeader } from '../components/ui/Page'
import { Panel } from '../components/ui/Panel'
import { useData } from '../hooks/useData'
import { setLibraryQuery, useLibraryQuery } from '../hooks/useLibraryQuery'
import { href } from '../hooks/useRouter'
import { plural } from '../services/format'
import type { Paper, ReadingStatus } from '../types/domain'

type Sort = 'added' | 'opened' | 'title' | 'author' | 'year'

const sorters: Record<Sort, (a: Paper, b: Paper) => number> = {
  added: (a, b) => b.addedAt.localeCompare(a.addedAt),
  opened: (a, b) => (b.openedAt ?? '').localeCompare(a.openedAt ?? ''),
  title: (a, b) => a.title.localeCompare(b.title),
  author: (a, b) => (a.authors[0]?.family ?? '~').localeCompare(b.authors[0]?.family ?? '~'),
  year: (a, b) => (b.year ?? 0) - (a.year ?? 0),
}

export function LibraryPage() {
  const { papers, collections } = useData()
  const query = useLibraryQuery()
  const [collection, setCollection] = useState<string>('all')
  const [status, setStatus] = useState<'all' | ReadingStatus>('all')
  const [favourites, setFavourites] = useState(false)
  const [sort, setSort] = useState<Sort>('added')
  const [view, setView] = useState<'list' | 'grid'>('list')
  const [acting, setActing] = useState<Paper | null>(null)

  const needle = query.trim().toLowerCase()
  const visible = papers
    .filter((p) => collection === 'all' || (p.collectionId ?? 'none') === collection)
    .filter((p) => status === 'all' || p.status === status)
    .filter((p) => !favourites || p.favourite)
    .filter(
      (p) =>
        !needle ||
        [p.title, p.venue, p.year, p.doi, ...p.keywords, ...p.authors.map((a) => `${a.given} ${a.family}`)]
          .join(' ')
          .toLowerCase()
          .includes(needle),
    )
    .sort(sorters[sort])
  const reset = () => {
    setLibraryQuery('')
    setCollection('all')
    setStatus('all')
    setFavourites(false)
  }
  const unfiled = papers.filter((p) => !p.collectionId).length
  const Item = view === 'list' ? PaperRow : PaperCard

  return (
    <Page>
      <PageHeader
        title="Research library"
        description={plural(papers.length, 'paper')}
        actions={
          <>
            <LinkButton href={href('find')} icon={Search}>
              Find papers online
            </LinkButton>
            <LinkButton href={href('upload')} variant="primary" icon={Upload}>
              Upload papers
            </LinkButton>
          </>
        }
      />

      {papers.length === 0 ? (
        <Panel>
          <EmptyState
            icon={Library}
            title="No papers yet"
            description="Upload your first PDF to start a library. You can file it into a collection as you add it."
            className="py-24"
            actions={
              <LinkButton href={href('upload')} variant="primary" icon={Upload}>
                Upload papers
              </LinkButton>
            }
          />
        </Panel>
      ) : (
        <>
          <div className="flex flex-col gap-3 md:flex-row">
            <SearchInput
              label="Search papers"
              placeholder="Search title, author, keyword or year"
              value={query}
              onChange={setLibraryQuery}
              className="flex-1"
            />
            <div className="flex gap-2">
              <Select
                label="Reading status"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'all' | ReadingStatus)}
                className="flex-1 md:w-40"
              >
                <option value="all">Any status</option>
                <option value="unread">Not started</option>
                <option value="reading">Reading</option>
                <option value="read">Read</option>
              </Select>
              <Select
                label="Sort by"
                value={sort}
                onChange={(e) => setSort(e.target.value as Sort)}
                className="flex-1 md:w-44"
              >
                <option value="added">Recently added</option>
                <option value="opened">Recently opened</option>
                <option value="title">Title</option>
                <option value="author">First author</option>
                <option value="year">Publication year</option>
              </Select>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-3">
            <div
              role="group"
              aria-label="Collections"
              className="-mx-1 flex min-w-0 flex-1 gap-2 overflow-x-auto p-1"
            >
              <FilterChip active={collection === 'all'} onClick={() => setCollection('all')}>
                All
              </FilterChip>
              {collections.map((c) => (
                <FilterChip key={c.id} active={collection === c.id} onClick={() => setCollection(c.id)}>
                  <span className="size-2.5 rounded-[3px]" style={{ background: shade(c.color) }} />
                  {c.name}
                  <span className="opacity-60">{papers.filter((p) => p.collectionId === c.id).length}</span>
                </FilterChip>
              ))}
              {unfiled > 0 && (
                <FilterChip active={collection === 'none'} onClick={() => setCollection('none')}>
                  Unfiled <span className="opacity-60">{unfiled}</span>
                </FilterChip>
              )}
              <FilterChip active={favourites} onClick={() => setFavourites(!favourites)}>
                <Star size={14} aria-hidden />
                Favourites
              </FilterChip>
            </div>
            <div className="hidden shrink-0 gap-1 sm:flex">
              <IconButton
                icon={List}
                label="List view"
                active={view === 'list'}
                onClick={() => setView('list')}
              />
              <IconButton
                icon={LayoutGrid}
                label="Card view"
                active={view === 'grid'}
                onClick={() => setView('grid')}
              />
            </div>
          </div>

          <p className="mt-4 mb-2 text-sm text-ink-faint" aria-live="polite">
            Showing {visible.length} of {papers.length}
          </p>
          {visible.length === 0 ? (
            <Panel>
              <EmptyState
                icon={SearchX}
                title="No matching papers"
                description="Try a shorter search or remove a filter."
                actions={<Button onClick={reset}>Clear search and filters</Button>}
              />
            </Panel>
          ) : (
            <ul
              className={
                view === 'list'
                  ? 'divide-y divide-line rounded-panel border border-line bg-surface'
                  : 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3'
              }
            >
              {visible.map((p) => (
                <Item key={p.id} paper={p} collections={collections} onMore={setActing} />
              ))}
            </ul>
          )}
        </>
      )}
      <PaperActions paper={acting} onClose={() => setActing(null)} />
    </Page>
  )
}
