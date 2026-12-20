import { Plus, Trash2 } from 'lucide-react'
import { dataStore } from '../../services'
import { relativeDate } from '../../services/format'
import type { Conversation, Id } from '../../types/domain'
import { Button, IconButton } from '../ui/Button'
import { cx } from '../ui/cx'

export function HistoryList({
  conversations,
  activeId,
  onSelect,
}: {
  conversations: Conversation[]
  activeId: Id | null
  onSelect: (id: Id | null) => void
}) {
  return (
    <div className="space-y-3">
      <Button icon={Plus} className="w-full" onClick={() => onSelect(null)}>
        New conversation
      </Button>
      {conversations.length === 0 ? (
        <p className="px-1 text-sm text-ink-faint">No conversations yet.</p>
      ) : (
        <ul className="space-y-1">
          {conversations.map((c) => (
            <li
              key={c.id}
              className={cx(
                'flex items-center rounded-control',
                c.id === activeId ? 'bg-accent-soft' : 'hover:bg-sunken',
              )}
            >
              <button
                type="button"
                aria-current={c.id === activeId}
                onClick={() => onSelect(c.id)}
                className="min-w-0 flex-1 px-3 py-2 text-left"
              >
                <span className="line-clamp-2 text-[0.95rem] leading-snug font-semibold">{c.title}</span>
                <span className="text-sm text-ink-faint">{relativeDate(c.updatedAt)}</span>
              </button>
              <IconButton
                icon={Trash2}
                label={`Delete conversation: ${c.title}`}
                className="size-9"
                onClick={() => {
                  void dataStore.conversations.remove(c.id)
                  if (c.id === activeId) onSelect(null)
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
