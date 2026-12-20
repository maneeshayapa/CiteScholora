import { Logo, LogoMark } from '../components/brand/Logo'
import { cx } from '../components/ui/cx'
import { href, type RouteName } from '../hooks/useRouter'
import { allItems, settingsItem, type NavItem } from './navigation'

function Item({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <a
      href={href(item.route)}
      title={item.label}
      aria-current={active ? 'page' : undefined}
      className={cx(
        'relative flex h-10 items-center gap-3 rounded-control px-3 text-[0.95rem] font-semibold justify-center xl:justify-start',
        active ? 'bg-rail-hover text-rail-ink' : 'text-rail-soft hover:bg-rail-hover hover:text-rail-ink',
      )}
    >
      {active && <span aria-hidden className="absolute top-2 bottom-2 -left-3 w-1 rounded-r bg-marker" />}
      <item.icon size={18} className={cx('shrink-0', active && 'text-marker')} aria-hidden />
      <span className="sr-only xl:not-sr-only">{item.label}</span>
    </a>
  )
}

/** Icon rail on medium widths, full labels on wide screens. */
export function Sidebar({ current }: { current: RouteName }) {
  const primary = allItems.filter((item) =>
    ['dashboard', 'library', 'find', 'assistant'].includes(item.route),
  )
  const research = allItems.filter((item) =>
    ['upload', 'reader', 'workspace', 'proposal'].includes(item.route),
  )
  const analysis = allItems.filter((item) => ['related', 'compare', 'gaps', 'citations'].includes(item.route))
  return (
    <aside className="hidden w-[4.5rem] shrink-0 flex-col bg-rail text-rail-ink lg:flex xl:w-64">
      <a
        href={href('dashboard')}
        aria-label="CiteScholora home"
        className="flex h-[4.5rem] items-center justify-center px-4 xl:justify-start xl:px-5"
      >
        <span className="xl:hidden">
          <LogoMark />
        </span>
        <Logo className="hidden xl:flex" />
      </a>
      <nav aria-label="Main" className="flex-1 space-y-6 overflow-y-auto px-3 pt-2">
        <div role="group" aria-label="Workspace">
          <p className="mb-1.5 hidden px-3 text-sm text-rail-soft/80 xl:block">Workspace</p>
          <div className="space-y-0.5">
            {primary.map((item) => (
              <Item key={item.route} item={item} active={current === item.route} />
            ))}
          </div>
        </div>
        <details
          className="group"
          open={
            research.some((item) => item.route === current) || analysis.some((item) => item.route === current)
          }
        >
          <summary className="mb-1.5 flex h-10 cursor-pointer list-none items-center justify-center rounded-control px-3 text-sm text-rail-soft/80 hover:bg-rail-hover hover:text-rail-ink xl:justify-between">
            <span className="sr-only xl:not-sr-only">More tools</span>
            <span aria-hidden className="transition-transform group-open:rotate-90">
              ›
            </span>
          </summary>
          <div className="mb-2 space-y-0.5" role="group" aria-label="Research tools">
            {research.map((item) => (
              <Item key={item.route} item={item} active={current === item.route} />
            ))}
          </div>
          <div className="space-y-0.5" role="group" aria-label="Analysis">
            {analysis.map((item) => (
              <Item key={item.route} item={item} active={current === item.route} />
            ))}
          </div>
        </details>
      </nav>
      <div className="border-t border-white/10 p-3">
        <Item item={settingsItem} active={current === 'settings'} />
        <p className="mt-3 hidden px-3 pb-1 font-serif text-sm text-rail-soft italic xl:block">
          Think. Research. Discover.
        </p>
      </div>
    </aside>
  )
}
