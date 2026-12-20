import type { AnchorHTMLAttributes, HTMLAttributes, ReactNode } from 'react'
import { cx } from './cx'

export function Panel({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={cx('rounded-panel border border-line bg-surface', className)} {...props} />
}

export function SectionHeading({ title, action, id }: { title: string; action?: ReactNode; id?: string }) {
  return (
    <div className="mb-3 flex min-h-9 items-center justify-between gap-3">
      <h2 id={id} className="text-lg font-semibold">
        {title}
      </h2>
      {action}
    </div>
  )
}

export function TextLink({ href, children, className, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a href={href} className={cx('text-sm font-semibold text-accent hover:underline', className)} {...props}>
      {children}
    </a>
  )
}
