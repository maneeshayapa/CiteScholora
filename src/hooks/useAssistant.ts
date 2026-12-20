import { useEffect, useRef, useState } from 'react'
import { dataStore } from '../services'
import { assistantService, warmResearchAssistant } from '../services/assistantService'
import { createId } from '../services/id'
import { useToast } from './useToast'
import type { ChatMessage, Conversation, Id, SourceReference } from '../types/domain'

const message = (role: ChatMessage['role'], text: string, sources: SourceReference[] = []): ChatMessage => ({
  id: createId('m'),
  role,
  text,
  sources,
  createdAt: new Date().toISOString(),
})

/** Sends questions to the assistant service and persists the conversation. */
export function useAssistant(
  conversation: Conversation | null,
  paperIds: Id[],
  onStarted?: (id: Id) => void,
) {
  const [pendingId, setPendingId] = useState<Id | null>(null)
  const [retryingId, setRetryingId] = useState<Id | null>(null)
  const [progress, setProgress] = useState('')
  const toast = useToast()
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  useEffect(() => {
    warmResearchAssistant()
  }, [])

  const answer = async (question: string, signal: AbortSignal) => {
    const result = await assistantService.ask({ question, paperIds }, signal, setProgress)
    signal.throwIfAborted()
    return result.status === 'answered'
      ? message('assistant', result.text, result.sources)
      : message('notice', result.reason)
  }

  const send = async (question: string) => {
    const text = question.trim()
    if (!text || controller.current) return
    const abort = new AbortController()
    controller.current = abort
    const base: Conversation = conversation ?? {
      id: createId('c'),
      title: text.slice(0, 90),
      paperIds,
      messages: [],
      updatedAt: '',
    }
    const asked: Conversation = {
      ...base,
      paperIds,
      messages: [...base.messages, message('user', text)],
      updatedAt: new Date().toISOString(),
    }
    setPendingId(asked.id)
    setProgress('Preparing your question…')
    try {
      await dataStore.conversations.save(asked)
      abort.signal.throwIfAborted()
      if (!conversation) onStarted?.(asked.id)
      const reply = await answer(text, abort.signal)
      await dataStore.conversations.save({ ...asked, messages: [...asked.messages, reply] })
    } catch (error) {
      if (!abort.signal.aborted && (error as Error).name !== 'AbortError') {
        await dataStore.conversations
          .save({
            ...asked,
            messages: [...asked.messages, message('notice', 'The question could not be sent. Try again.')],
          })
          .catch(() => toast('The conversation could not be saved'))
      }
    } finally {
      controller.current = null
      setPendingId(null)
    }
  }

  const retry = async (noticeId: Id) => {
    if (!conversation || controller.current) return
    const index = conversation.messages.findIndex((item) => item.id === noticeId && item.role === 'notice')
    const question = conversation.messages[index - 1]
    if (question?.role !== 'user') return

    const abort = new AbortController()
    controller.current = abort
    setPendingId(conversation.id)
    setRetryingId(noticeId)
    setProgress('Preparing your question…')
    try {
      const reply = await answer(question.text, abort.signal)
      await dataStore.conversations.replaceNotice(conversation.id, noticeId, { ...reply, id: noticeId })
    } catch {
      if (!abort.signal.aborted) toast('The question could not be retried')
    } finally {
      controller.current = null
      setPendingId(null)
      setRetryingId(null)
    }
  }

  return { send, retry, stop: () => controller.current?.abort(), pendingId, retryingId, progress }
}
