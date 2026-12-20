import { Menu } from 'lucide-react'
import { useState } from 'react'
import { cx } from '../components/ui/cx'
import { Sheet } from '../components/ui/Sheet'
import { href, type RouteName } from '../hooks/useRouter'
import { allItems, mobileRoutes } from './navigation'

export function MobileNav({ current }: { current: RouteName }) {
  const [open, setOpen] = useState(false)
  const primary = allItems.filter((i) => mobileRoutes.includes(i.route))
  const rest = allItems.filter((i) => !mobileRoutes.includes(i.route))
  const tab = (active: boolean) =>
    cx(
      'flex h-16 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold',
      active ? 'text-ink' : 'text-ink-faint',
    )
  const mark = (active: boolean) =>
    cx('flex h-7 w-12 items-center justify-center rounded-full', active && 'bg-marker text-[#171b3a]')

  return (
    <>
      <nav aria-label="Main" className="safe-bottom flex shrink-0 border-t border-line bg-surface lg:hidden">
        {primary.map((item) => (
          <a
            key={item.route}
            href={href(item.route)}
            aria-current={current === item.route ? 'page' : undefined}
            className={tab(current === item.route)}
          >
            <span className={mark(current === item.route)}>
              <item.icon size={19} aria-hidden />
            </span>
            {item.label}
          </a>
        ))}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={tab(rest.some((i) => i.route === current))}
        >
          <span className={mark(rest.some((i) => i.route === current))}>
            <Menu size={19} aria-hidden />
          </span>
          More
        </button>
      </nav>
      <Sheet open={open} onClose={() => setOpen(false)} title="More">
        <div className="grid grid-cols-2 gap-2">
          {rest.map((item) => (
            <a
              key={item.route}
              href={href(item.route)}
              onClick={() => setOpen(false)}
              className={cx(
                'flex items-center gap-3 rounded-control border px-3 py-3.5 text-sm font-semibold',
                current === item.route ? 'border-accent bg-accent-soft' : 'border-line',
              )}
            >
              <item.icon size={18} className="shrink-0 text-accent" aria-hidden />
              {item.label}
            </a>
          ))}
        </div>
      </Sheet>
    </>
  )
}
