import { useState } from 'react'
import type { ActivityDay } from '../../types/domain'
import { Panel, SectionHeading } from '../ui/Panel'
import { cx } from '../ui/cx'

const weekLabel = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

export function ActivityChart({ activity }: { activity: ActivityDay[] }) {
  const grouped = new Map<string, { start: string; pages: number; active: number }>()
  for (const day of activity) {
    const monday = new Date(`${day.date}T00:00:00Z`)
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7))
    const start = monday.toISOString().slice(0, 10)
    const week = grouped.get(start) ?? { start, pages: 0, active: 0 }
    week.pages += day.pagesRead
    if (day.pagesRead) week.active++
    grouped.set(start, week)
  }
  const weeks = [...grouped.values()].sort((a, b) => a.start.localeCompare(b.start)).slice(-12)
  const [selected, setSelected] = useState<number | null>(null)
  const index = selected !== null && selected < weeks.length ? selected : weeks.length - 1
  const week = weeks[index]
  const max = Math.max(1, ...weeks.map((w) => w.pages))

  return (
    <Panel className="p-5">
      <SectionHeading
        title="Research activity"
        action={<span className="text-sm text-ink-faint">Pages visited per week</span>}
      />
      {!week ? (
        <p className="py-8 text-ink-faint">Activity appears after you start reading.</p>
      ) : (
        <>
          <p className="text-ink-soft">
            <span className="font-serif text-2xl font-semibold text-ink">{week.pages}</span> pages over{' '}
            {week.active} days, week of {weekLabel(week.start)}
          </p>
          <div className="mt-4 flex h-32 items-end gap-1.5 border-b border-line">
            {weeks.map((w, i) => (
              <button
                key={w.start}
                type="button"
                aria-label={`Week of ${weekLabel(w.start)}: ${w.pages} pages`}
                aria-pressed={i === index}
                onClick={() => setSelected(i)}
                onMouseEnter={() => setSelected(i)}
                onFocus={() => setSelected(i)}
                className="flex h-full flex-1 items-end"
              >
                <span
                  className={cx('w-full rounded-t', i === index ? 'bg-accent' : 'bg-line-strong')}
                  style={{ height: `${Math.max(3, (w.pages / max) * 100)}%` }}
                />
              </button>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-sm text-ink-faint">
            <span>{weekLabel(weeks[0]!.start)}</span>
            <span>Latest active week</span>
          </div>
        </>
      )}
    </Panel>
  )
}
