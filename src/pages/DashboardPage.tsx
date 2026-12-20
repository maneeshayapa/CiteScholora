import { Columns3, Library, MessageSquare, Network, Quote, Telescope, Upload } from 'lucide-react'
import { ActivityChart } from '../components/dashboard/ActivityChart'
import { ContinueReading } from '../components/dashboard/ContinueReading'
import { LibrarySummary } from '../components/dashboard/LibrarySummary'
import { FileDropzone } from '../components/papers/FileDropzone'
import { shadeFor } from '../components/papers/collectionColor'
import { LinkButton } from '../components/ui/Button'
import { EmptyState } from '../components/ui/Feedback'
import { Page, PageHeader } from '../components/ui/Page'
import { Panel, SectionHeading, TextLink } from '../components/ui/Panel'
import { useData } from '../hooks/useData'
import { usePreferences } from '../hooks/usePreferences'
import { href, navigate } from '../hooks/useRouter'
import { uploadQueue } from '../hooks/useUploadQueue'
import { authorLine, relativeDate } from '../services/format'

const shortcuts = [
  { route: 'compare', icon: Columns3, title: 'Compare papers', text: 'Set studies side by side' },
  {
    route: 'gaps',
    icon: Telescope,
    title: 'Find research gaps',
    text: 'See what your library has not covered',
  },
  { route: 'related', icon: Network, title: 'Related research', text: 'Follow shared topics and methods' },
  { route: 'citations', icon: Quote, title: 'Build a reference list', text: 'Format and export citations' },
] as const

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

export function DashboardPage() {
  const { papers, collections, annotations, conversations, activity } = useData()
  const { preferences } = usePreferences()
  const opened = papers.filter((p) => p.openedAt).sort((a, b) => b.openedAt!.localeCompare(a.openedAt!))
  const latest = opened[0]
  const reading = papers.filter((p) => p.status === 'reading').length
  const name = preferences.displayName.trim()
  const addFiles = (files: File[]) => {
    void uploadQueue.add(files)
    navigate('upload')
  }

  return (
    <Page>
      <PageHeader
        title={`${greeting()}${name ? `, ${name}` : ''}`}
        description={
          papers.length === 0
            ? 'Add your first paper to start your research workspace.'
            : `${new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}. ${reading === 0 ? 'Nothing in progress.' : `${reading} ${reading === 1 ? 'paper' : 'papers'} in progress.`}`
        }
      />

      {papers.length === 0 ? (
        <div className="space-y-6">
          <FileDropzone onFiles={addFiles} />
          <Panel>
            <EmptyState
              icon={Library}
              title="Your library is empty"
              description="Upload a PDF above to start building your library."
            />
          </Panel>
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0 space-y-6">
            {latest && (
              <ContinueReading
                paper={latest}
                collections={collections}
                annotation={annotations.find((a) => a.paperId === latest.id)}
              />
            )}

            <section aria-labelledby="recent">
              <SectionHeading
                id="recent"
                title="Recently opened"
                action={<TextLink href={href('library')}>All papers</TextLink>}
              />
              {opened.length < 2 ? (
                <Panel className="p-5 text-ink-faint">Papers you open are listed here.</Panel>
              ) : (
                <ul className="grid gap-3 sm:grid-cols-3">
                  {opened.slice(1, 4).map((p) => (
                    <li key={p.id}>
                      <a
                        href={href('reader', p.id)}
                        className="flex h-full flex-col rounded-panel border border-t-4 border-line bg-surface p-4 hover:shadow-lift"
                        style={{ borderTopColor: shadeFor(collections, p.collectionId) }}
                      >
                        <span className="line-clamp-3 font-serif leading-snug font-semibold">{p.title}</span>
                        <span className="mt-auto pt-3 text-sm text-ink-faint">
                          {authorLine(p)}
                          <br />
                          {relativeDate(p.openedAt!)}
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <ActivityChart activity={activity} />

            <section aria-labelledby="shortcuts">
              <SectionHeading id="shortcuts" title="Research shortcuts" />
              <Panel className="grid divide-y divide-line overflow-hidden sm:grid-cols-2 sm:divide-y-0">
                {shortcuts.map(({ route, icon: Icon, title, text }) => (
                  <a key={route} href={href(route)} className="flex items-center gap-3.5 p-4 hover:bg-sunken">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent">
                      <Icon size={19} aria-hidden />
                    </span>
                    <span>
                      <span className="block font-semibold">{title}</span>
                      <span className="text-sm text-ink-faint">{text}</span>
                    </span>
                  </a>
                ))}
              </Panel>
            </section>
          </div>

          <aside className="min-w-0 space-y-6">
            <LibrarySummary papers={papers} collections={collections} />
            <div>
              <FileDropzone compact onFiles={addFiles} />
              <LinkButton
                href={href('upload')}
                variant="ghost"
                size="sm"
                icon={Upload}
                className="mt-1 w-full"
              >
                Open the upload screen
              </LinkButton>
            </div>
            <Panel className="p-5">
              <SectionHeading
                title="Recent conversations"
                action={<TextLink href={href('assistant')}>Ask</TextLink>}
              />
              {conversations.length === 0 ? (
                <p className="text-ink-faint">Your questions to the assistant appear here.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {conversations.slice(0, 4).map((c) => (
                    <li key={c.id}>
                      <a href={href('assistant', c.id)} className="flex gap-3 py-3 hover:text-accent">
                        <MessageSquare size={17} className="mt-1 shrink-0 text-ink-faint" aria-hidden />
                        <span className="min-w-0">
                          <span className="line-clamp-2 leading-snug">{c.title}</span>
                          <span className="text-sm text-ink-faint">{relativeDate(c.updatedAt)}</span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </aside>
        </div>
      )}
    </Page>
  )
}
