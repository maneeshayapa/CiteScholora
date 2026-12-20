import { invoke, isTauri } from '@tauri-apps/api/core'
import type { Id, SourceReference } from '../types/domain'
import { dataStore } from './index'
import { visitPaperEvidence } from './paperEvidence'
import {
  findLocalEvidence,
  formatResearchFindings,
  isAbstractSummaryRequest,
  rankResearchPassages,
  type Passage,
} from './researchEvidence'

export interface AssistantRequest {
  question: string
  paperIds: Id[]
}

export type AssistantResult =
  | { status: 'answered'; text: string; sources: SourceReference[]; evidenceSummary?: boolean }
  | { status: 'unavailable'; reason: string }

export interface AssistantService {
  ask(
    request: AssistantRequest,
    signal?: AbortSignal,
    onProgress?: (status: string) => void,
  ): Promise<AssistantResult>
}

const unavailable = (reason: string): AssistantResult => ({ status: 'unavailable', reason })

async function researchProvider(signal?: AbortSignal) {
  if (isTauri() && (await invoke<boolean>('research_configured').catch(() => false)))
    return { endpoint: 'native', mode: 'openai' }
  const endpoints = isTauri() ? [await desktopEndpoint(signal)] : ['/_research', 'http://127.0.0.1:4317']
  for (const endpoint of endpoints) {
    signal?.throwIfAborted()
    try {
      const timeout = AbortSignal.timeout(1800)
      const response = await fetch(`${endpoint}/status`, {
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      })
      const status = response.ok ? await response.json() : null
      if (status?.configured === true)
        return { endpoint, mode: status.provider === 'local-ai' ? 'local-ai' : 'openai' }
    } catch {
      signal?.throwIfAborted()
    }
  }
  return null
}

export async function researchServiceStatus(signal?: AbortSignal) {
  return (await researchProvider(signal))?.mode ?? 'local-search'
}

let startingDesktopService: Promise<string> | undefined
function desktopEndpoint(signal?: AbortSignal) {
  const endpoint = 'http://127.0.0.1:4317'
  startingDesktopService ??= (async () => {
    if (await invoke<boolean>('ensure_local_research').catch(() => false)) {
      for (let attempt = 0; attempt < 8; attempt++) {
        try {
          if ((await fetch(`${endpoint}/status`, { signal: AbortSignal.timeout(600) })).ok) break
        } catch {}
        await new Promise((resolve) => setTimeout(resolve, 150))
      }
    }
    return endpoint
  })().finally(() => {
    startingDesktopService = undefined
  })
  return startingDesktopService.then((url) => {
    signal?.throwIfAborted()
    return url
  })
}

export async function warmResearchAssistant() {
  const endpoint = isTauri() ? await desktopEndpoint() : '/_research'
  await fetch(`${endpoint}/warm`, { method: 'POST', signal: AbortSignal.timeout(1500) }).catch(() => {})
}

export async function suggestProposalSection(
  input: {
    topic?: string
    section?: string
    notes?: string
    titles?: string[]
    text?: string
    action?: string
  },
  signal: AbortSignal,
) {
  const endpoint = isTauri() ? await desktopEndpoint(signal) : '/_research'
  const response = await fetch(`${endpoint}/proposal`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    signal,
  })
  const body = await response.json()
  if (!response.ok || typeof body.draft !== 'string' || !body.draft.trim())
    throw new Error(typeof body.error === 'string' ? body.error : 'AI did not return a draft.')
  return body.draft.trim() as string
}

export const assistantService: AssistantService = {
  async ask({ question, paperIds }, signal, onProgress) {
    signal?.throwIfAborted()
    if (/^(?:hi|hello|hey)[!., ]*$/i.test(question.trim())) {
      return {
        status: 'answered',
        text: paperIds.length
          ? 'Hi! Ask me about the selected PDF. I can find passages and link you to their pages.'
          : 'Hi! Choose an uploaded PDF and ask me about it.',
        sources: [],
      }
    }
    if (!paperIds.length) return unavailable('Choose an uploaded PDF in the paper scope before asking.')
    if (paperIds.length > 6) return unavailable('Select up to six PDFs for each question.')
    if (!question.trim() || question.length > 2000)
      return unavailable('Enter a question of up to 2,000 characters.')

    const papers = (await dataStore.papers.list()).filter((paper) => paperIds.includes(paper.id))
    if (papers.length !== paperIds.length || papers.some((paper) => paper.source.kind !== 'imported')) {
      return unavailable('Select uploaded PDFs that are available in your library.')
    }
    const ranked = []
    for (const paper of papers) {
      signal?.throwIfAborted()
      const ranker = rankResearchPassages(question)
      try {
        await visitPaperEvidence(paper, ranker.add, signal, onProgress)
      } catch (error) {
        signal?.throwIfAborted()
        return unavailable(error instanceof Error ? error.message : 'The PDF could not be read.')
      }
      const passages = ranker.take()
      if (!passages.length) {
        return unavailable(
          `No readable English text was found in “${paper.title}”. Try a clearer scan or a searchable PDF.`,
        )
      }
      ranked.push(passages)
    }

    const bestPerPaper = ranked.map(([best]) => best)
    const remaining = ranked.flatMap((passages) => passages.slice(1)).sort((a, b) => b.score - a.score)
    const passages = new Map(
      [...bestPerPaper, ...remaining].slice(0, 12).map((passage, index) => [`p${index + 1}`, passage]),
    )
    return answerFromEvidence(question, passages, signal, onProgress, isAbstractSummaryRequest(question))
  },
}

export async function answerFromEvidence(
  question: string,
  passages: ReadonlyMap<string, Passage>,
  signal?: AbortSignal,
  onProgress?: (status: string) => void,
  requireGeneration = false,
): Promise<AssistantResult> {
  const provider = await researchProvider(signal)
  if (!provider)
    return requireGeneration
      ? unavailable('AI synthesis requires the local model or an OpenAI key.')
      : { status: 'answered', ...findLocalEvidence(question, passages.values()) }
  try {
    onProgress?.(
      provider.mode === 'local-ai'
        ? 'Generating an answer on this device…'
        : 'Waiting for a research answer…',
    )
    const scope = [...new Set([...passages.values()].map((passage) => passage.paperId))]
    const input = {
      question,
      passages: [...passages].map(([id, { paperId, text }]) => ({
        id,
        text,
        group: scope.indexOf(paperId) + 1,
      })),
    }
    let answer: unknown
    if (provider.endpoint === 'native') {
      answer = await invoke('ask_research', input)
      signal?.throwIfAborted()
    } else {
      const response = await fetch(`${provider.endpoint}/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify(input),
      })
      const body = await response.json()
      if (!response.ok)
        return unavailable(typeof body?.error === 'string' ? body.error : 'The research request failed.')
      answer = body
    }
    const verified = formatResearchFindings(answer, passages)
    if (!verified)
      return unavailable(
        'The returned citations could not be verified against the PDF passages. Try a narrower question.',
      )
    const cited = new Set(verified.sources.map((source) => source.paperId)).size
    return {
      status: 'answered',
      ...verified,
      evidenceSummary: (answer as { evidenceSummary?: boolean })?.evidenceSummary === true,
      text:
        scope.length > 1 && cited > 0 && cited < scope.length
          ? `${verified.text}\n\nPage citations cover ${cited} of the ${scope.length} selected papers.`
          : verified.text,
    }
  } catch (error) {
    signal?.throwIfAborted()
    return unavailable(
      typeof error === 'string' ? error : 'The research service could not be reached. Try again.',
    )
  }
}
