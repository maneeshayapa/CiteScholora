import { PlugZap } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { href } from '../../hooks/useRouter'
import type { ChatMessage } from '../../types/domain'
import { LogoMark } from '../brand/Logo'
import { TextLink } from '../ui/Panel'
import { Skeleton } from '../ui/Feedback'
import { SourceCard } from './SourceCard'

function Message({
  message,
  onRetry,
  pending,
}: {
  message: ChatMessage
  onRetry?: () => void
  pending: boolean
}) {
  if (message.role === 'user') {
    return (
      <li className="ml-auto w-fit max-w-[85%] rounded-panel rounded-br-sm bg-accent px-4 py-2.5 whitespace-pre-wrap text-on-accent">
        {message.text}
      </li>
    )
  }
  if (message.role === 'notice') {
    const legacy =
      message.text === 'Start the local research service with npm run research:api and try again.'
    return (
      <li className="flex gap-3 rounded-panel border border-dashed border-line-strong p-4">
        <PlugZap size={18} className="mt-0.5 shrink-0 text-ink-faint" aria-hidden />
        <div>
          <p className="text-ink-soft">
            {legacy ? 'This question was saved before local PDF search was available.' : message.text}
          </p>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                disabled={pending}
                className="font-semibold text-accent hover:underline disabled:opacity-50"
              >
                Retry question
              </button>
            )}
            {!legacy && <TextLink href={href('settings')}>View assistant settings</TextLink>}
          </div>
        </div>
      </li>
    )
  }
  return (
    <li className="flex gap-3">
      <LogoMark size={28} />
      <div className="min-w-0 flex-1 space-y-3">
        <p className="max-w-[68ch] font-serif leading-relaxed whitespace-pre-wrap">{message.text}</p>
        {message.sources.map((s, i) => (
          <SourceCard key={i} source={s} index={i + 1} />
        ))}
      </div>
    </li>
  )
}

export function ChatThread({
  messages,
  pending,
  progress,
  onStop,
  onRetry,
  retryingId,
}: {
  messages: ChatMessage[]
  pending: boolean
  progress: string
  onStop: () => void
  onRetry: (id: string) => void
  retryingId: string | null
}) {
  const end = useRef<HTMLDivElement>(null)
  const sending = pending && !retryingId
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' })
  }, [messages.length, sending])
  const unanswered = !pending && messages[messages.length - 1]?.role === 'user'
  const progressRow = (
    <li key="progress" role="status" className="flex gap-3">
      <LogoMark size={28} />
      <div className="flex-1 space-y-2 pt-1">
        <p className="text-sm text-ink-faint">
          {progress}{' '}
          <button type="button" onClick={onStop} className="ml-2 font-semibold text-accent hover:underline">
            Stop
          </button>
        </p>
        <Skeleton className="h-3.5 w-11/12" />
        <Skeleton className="h-3.5 w-4/5" />
        <Skeleton className="h-3.5 w-2/3" />
      </div>
    </li>
  )

  return (
    <>
      <ol className="space-y-5" aria-live="polite">
        {messages.map((m, i) =>
          m.id === retryingId ? (
            progressRow
          ) : (
            <Message
              key={m.id}
              message={m}
              pending={pending}
              onRetry={messages[i - 1]?.role === 'user' ? () => onRetry(m.id) : undefined}
            />
          ),
        )}
        {sending && progressRow}
        {unanswered && (
          <li className="text-sm text-ink-faint">Saved question. No answer has been generated.</li>
        )}
      </ol>
      <div ref={end} />
    </>
  )
}
