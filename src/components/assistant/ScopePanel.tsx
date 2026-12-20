import { X } from 'lucide-react'
import type { Conversation, Id, Paper } from '../../types/domain'
import { PaperPicker } from '../papers/PaperPicker'
import { IconButton } from '../ui/Button'
import { SourceCard } from './SourceCard'

export function ScopePanel({
  papers,
  scope,
  onScope,
  conversation,
}: {
  papers: Paper[]
  scope: Id[]
  onScope: (ids: Id[]) => void
  conversation: Conversation | null
}) {
  const sources = conversation?.messages.flatMap((m) => m.sources) ?? []
  return (
    <div className="space-y-6">
      <section>
        <h2 className="mb-2 font-semibold">Papers in scope</h2>
        <PaperPicker
          label="Add a paper to scope"
          placeholder={scope.length ? 'Add another PDF' : 'Choose an uploaded PDF'}
          papers={papers}
          exclude={scope}
          value=""
          onChange={(id) => id && onScope([...scope, id])}
        />
        <ul className="mt-2 space-y-1">
          {papers
            .filter((p) => scope.includes(p.id))
            .map((p) => (
              <li key={p.id} className="flex items-center gap-2 rounded-control bg-sunken py-1 pr-1 pl-3">
                <span className="line-clamp-2 min-w-0 flex-1 text-sm">{p.title}</span>
                <IconButton
                  icon={X}
                  label={`Remove ${p.title} from scope`}
                  className="size-8"
                  onClick={() => onScope(scope.filter((id) => id !== p.id))}
                />
              </li>
            ))}
        </ul>
      </section>
      <section>
        <h2 className="mb-2 font-semibold">Sources</h2>
        {sources.length > 0 ? (
          <div className="space-y-2">
            {sources.map((s, i) => (
              <SourceCard key={i} source={s} index={i + 1} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-ink-soft">Cited passages will appear here after you get an answer.</p>
        )}
      </section>
    </div>
  )
}
