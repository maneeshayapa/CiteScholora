import { cx } from '../ui/cx'

/** A pair of citation brackets holding a highlighted line. */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="shrink-0">
      <rect width="32" height="32" rx="7" fill="#3a43c9" />
      <rect x="9" y="17" width="14" height="5" rx="1" fill="#f4d35e" />
      <path d="M11 8H7v16h4M21 8h4v16h-4" fill="none" stroke="#fff" strokeWidth="2.4" />
    </svg>
  )
}

export function Logo({ tagline, className }: { tagline?: boolean; className?: string }) {
  return (
    <span className={cx('flex items-center gap-2.5', className)}>
      <LogoMark />
      <span className="leading-tight">
        <span className="block font-serif text-[1.2rem] font-semibold tracking-tight">CiteScholora</span>
        {tagline && <span className="block text-[0.8rem] opacity-70">Think. Research. Discover.</span>}
      </span>
    </span>
  )
}
