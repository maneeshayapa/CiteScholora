import { useState } from 'react'
import { useAssistant } from '../../hooks/useAssistant'
import { useData } from '../../hooks/useData'
import type { Id, Paper } from '../../types/domain'
import { ChatThread } from '../assistant/ChatThread'
import { Composer } from '../assistant/Composer'
import { SuggestedQuestions, paperQuestions } from '../assistant/SuggestedQuestions'
import { Notice } from '../ui/Feedback'

export function ReaderAssistant({ paper }: { paper: Paper }) {
  const { conversations } = useData()
  const [id, setId] = useState<Id | null>(null)
  const conversation = conversations.find((c) => c.id === id) ?? null
  const { send, retry, stop, pendingId, retryingId, progress } = useAssistant(conversation, [paper.id], setId)
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {conversation ? (
          <ChatThread
            messages={conversation.messages}
            pending={pendingId === conversation.id}
            progress={progress}
            onStop={stop}
            retryingId={retryingId}
            onRetry={(id) => void retry(id)}
          />
        ) : (
          <div className="space-y-4">
            <Notice>
              {paper.source.kind === 'sample'
                ? 'Open an uploaded PDF to ask questions about its pages.'
                : 'Ask about this PDF. Answers link to the passages used as sources.'}
            </Notice>
            <h3 className="font-semibold">Questions to start with</h3>
            {paper.source.kind === 'imported' && (
              <SuggestedQuestions questions={paperQuestions} onPick={(q) => void send(q)} />
            )}
          </div>
        )}
      </div>
      <div className="border-t border-line p-3">
        <Composer
          onSend={(t) => void send(t)}
          disabled={pendingId !== null || paper.source.kind === 'sample'}
          placeholder="Ask about this paper"
        />
      </div>
    </div>
  )
}
