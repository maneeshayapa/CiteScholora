import type { ReactNode } from 'react'
import { cx } from './cx'

export function Tag({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-md bg-sunken px-2 py-0.5 text-[0.8rem] font-semibold text-ink-soft',
        className,
      )}
    >
      {children}
    </span>
  )
}

export function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cx(
        'inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold',
        active
          ? 'border-ink bg-ink text-canvas'
          : 'border-line-strong bg-surface text-ink-soft hover:text-ink',
      )}
    >
      {children}
    </button>
  )
}
