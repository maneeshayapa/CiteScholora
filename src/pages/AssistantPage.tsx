import { History, Layers, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { ChatThread } from '../components/assistant/ChatThread'
import { Composer } from '../components/assistant/Composer'
import { HistoryList } from '../components/assistant/HistoryList'
import { ScopePanel } from '../components/assistant/ScopePanel'
import {
  SuggestedQuestions,
  libraryQuestions,
  paperQuestions,
} from '../components/assistant/SuggestedQuestions'
import { abstractSummaryQuestion } from '../services/researchEvidence'
import { Button } from '../components/ui/Button'
import { Sheet } from '../components/ui/Sheet'
import { useAssistant } from '../hooks/useAssistant'
import { useData } from '../hooks/useData'
import { plural } from '../services/format'
import type { Id } from '../types/domain'

/** `paperId` may name a paper (new chat about it) or a saved conversation. */
export function AssistantPage({ paperId: param }: { paperId: string | null }) {
  const { papers, conversations } = useData()
  const uploaded = papers.filter((paper) => paper.source.kind === 'imported')
  const linked = conversations.find((c) => c.id === param)
  const workspaceScope = param?.startsWith('scope:')
    ? param
        .slice(6)
        .split(',')
        .filter((id) => uploaded.some((p) => p.id === id))
    : null
  const [activeId, setActiveId] = useState<Id | null>(linked?.id ?? null)
  const [scope, setScope] = useState<Id[]>(
    linked?.paperIds ??
      workspaceScope ??
      (param && uploaded.some((p) => p.id === param)
        ? [param]
        : uploaded.length === 1
          ? [uploaded[0].id]
          : []),
  )
  const [sheet, setSheet] = useState<'history' | 'scope' | null>(null)
  const conversation = conversations.find((c) => c.id === activeId) ?? null
  const liveScope = scope.filter((id) => uploaded.some((p) => p.id === id))
  const scopedPaper = liveScope.length === 1 ? uploaded.find((paper) => paper.id === liveScope[0]) : undefined
  const { send, retry, stop, pendingId, retryingId, progress } = useAssistant(
    conversation,
    liveScope,
    setActiveId,
  )

  const select = (id: Id | null) => {
    setActiveId(id)
    setScope(
      conversations.find((c) => c.id === id)?.paperIds ?? (uploaded.length === 1 ? [uploaded[0].id] : []),
    )
    setSheet(null)
  }
  const history = <HistoryList conversations={conversations} activeId={activeId} onSelect={select} />
  const context = (
    <ScopePanel papers={uploaded} scope={liveScope} onScope={setScope} conversation={conversation} />
  )
  const scopeLabel = liveScope.length ? plural(liveScope.length, 'paper') : 'Choose PDFs'

  return (
    <div className="flex h-full">
      <aside
        aria-label="Conversation history"
        className="hidden w-72 shrink-0 overflow-y-auto border-r border-line bg-surface p-3 md:block"
      >
        {history}
      </aside>
      <section className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
          <h1 className="min-w-0 flex-1 truncate text-lg font-semibold">
            {conversation?.title ?? 'Research assistant'}
          </h1>
          <Button
            size="sm"
            variant="ghost"
            icon={History}
            className="md:hidden"
            aria-label="Conversation history"
            onClick={() => setSheet('history')}
          />
          <Button size="sm" icon={Layers} className="2xl:hidden" onClick={() => setSheet('scope')}>
            {scopeLabel}
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6">
          <div className="mx-auto max-w-3xl">
            {conversation ? (
              <ChatThread
                messages={conversation.messages}
                pending={pendingId === conversation.id}
                progress={progress}
                onStop={stop}
                retryingId={pendingId === conversation.id ? retryingId : null}
                onRetry={(id) => void retry(id)}
              />
            ) : (
              <div className="py-4 lg:py-10">
                <span className="mb-4 flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <Sparkles size={22} aria-hidden />
                </span>
                <h2 className="text-2xl font-semibold lg:text-3xl">What do you want to find out?</h2>
                <p className="mt-2 mb-6 max-w-[56ch] text-ink-soft">
                  {uploaded.length === 0
                    ? 'Upload a PDF to start. English scans are read with local text recognition.'
                    : scopedPaper && !scopedPaper.abstract.trim()
                      ? 'This paper has no saved abstract. You can request an AI-generated overview from its PDF evidence.'
                      : 'Choose the uploaded PDFs to use for your question.'}{' '}
                  An installed local model answers on this device. If OpenAI is configured, it receives your
                  question and selected excerpts.
                </p>
                <SuggestedQuestions
                  questions={
                    liveScope.length === 1
                      ? scopedPaper && !scopedPaper.abstract.trim()
                        ? [abstractSummaryQuestion, ...paperQuestions]
                        : paperQuestions
                      : libraryQuestions
                  }
                  onPick={(q) => void send(q)}
                />
              </div>
            )}
          </div>
        </div>
        <div className="px-3 pb-3 lg:px-4 lg:pb-4">
          <div className="mx-auto max-w-3xl">
            <Composer
              onSend={(t) => void send(t)}
              disabled={pendingId !== null}
              placeholder="Ask a research question"
            />
          </div>
        </div>
      </section>
      <aside
        aria-label="Scope and sources"
        className="hidden w-80 shrink-0 overflow-y-auto border-l border-line bg-surface p-4 2xl:block"
      >
        {context}
      </aside>
      <Sheet open={sheet === 'history'} onClose={() => setSheet(null)} title="Conversations">
        {history}
      </Sheet>
      <Sheet open={sheet === 'scope'} onClose={() => setSheet(null)} title="Scope and sources">
        {context}
      </Sheet>
    </div>
  )
}
