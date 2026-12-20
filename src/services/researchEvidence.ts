import type { SourceReference } from '../types/domain'

export interface Passage extends SourceReference {
  text: string
}

export const abstractSummaryQuestion =
  'Create an AI-generated abstract-style summary from this PDF. Cover the aim, methods, findings, and limitations in up to four concise sentences, and cite each sentence with PDF evidence.'

export const isAbstractSummaryRequest = (question: string) =>
  /^(?:create|write|generate) an? ai-generated abstract-style summary from this pdf\b/i.test(question.trim())

export const normalizeEvidence = (text: string) => text.normalize('NFC').replace(/\s+/gu, ' ').trim()

const limit = 1800
const words = (text: string) =>
  normalizeEvidence(text)
    .toLowerCase()
    .match(/[\p{L}\p{M}\p{N}]+/gu) ?? []
const ignored = new Set(
  'about after are could does from have how into many show that the their them these they this was were what when where which with would'.split(
    ' ',
  ),
)

function questionTerms(question: string) {
  const terms = new Set(words(question).filter((word) => word.length > 2 && !ignored.has(word)))
  if (/\b(?:research question|objectives?|aims?|purpose|problem statement)\b/i.test(question)) {
    for (const term of ['aim', 'aims', 'objective', 'objectives', 'purpose', 'investigate', 'examine'])
      terms.add(term)
  }
  if (/\b(?:findings|results|outcomes)\b/i.test(question)) {
    for (const term of ['results', 'findings', 'showed', 'found', 'significant']) terms.add(term)
  }
  if (/\b(?:methods?|methodology|study design|sample)\b/i.test(question)) {
    for (const term of ['methods', 'participants', 'sample', 'recruited', 'conducted']) terms.add(term)
  }
  if (/\b(?:limitations?|gaps?)\b/i.test(question)) {
    for (const term of ['limitation', 'limitations', 'limited', 'future', 'bias']) terms.add(term)
  }
  return terms
}

const matchCount = (text: string, terms: ReadonlySet<string>) =>
  [...new Set(words(text))].filter((word) => terms.has(word)).length

export function rankResearchPassages(question: string) {
  const terms = questionTerms(question)
  const top: (Passage & { score: number })[] = []
  return {
    add(page: Passage) {
      const text = normalizeEvidence(page.text)
      for (let start = 0; start < text.length;) {
        let end = Math.min(start + limit, text.length)
        if (end < text.length) {
          const wordEnd = text.lastIndexOf(' ', end)
          if (wordEnd > start + 1400) end = wordEnd
        }
        const excerpt = text.slice(start, end).trim()
        const score = matchCount(excerpt, terms)
        top.push({ ...page, text: excerpt, score })
        top.sort((a, b) => b.score - a.score)
        if (top.length > 12) top.pop()
        if (end === text.length) break
        const overlap = text.lastIndexOf(' ', end - 160)
        start = overlap > start ? overlap + 1 : end
      }
    },
    take() {
      return top
    },
  }
}

export function findLocalEvidence(question: string, passages: Iterable<Passage>) {
  const terms = questionTerms(question)
  const candidates = Array.from(passages).flatMap(({ paperId, page, text, ocr }) =>
    text
      .split(/(?<=[.!?])\s+/u)
      .filter((quote) => quote.length >= 12)
      .map((sentence) => {
        const chunks = sentence.match(/.{1,360}(?:\s|$)|.{1,360}/gu) ?? []
        const matches = chunks.map((chunk) => ({ quote: chunk.trim(), score: matchCount(chunk, terms) }))
        const best = matches.sort((a, b) => b.score - a.score)[0]
        return { paperId, page, ocr, ...best }
      }),
  )
  const seen = new Set<string>()
  const sources: SourceReference[] = candidates
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .filter(({ paperId, page, quote }) => {
      const identity = JSON.stringify([paperId, page, quote])
      if (seen.has(identity)) return false
      seen.add(identity)
      return true
    })
    .slice(0, 4)
    .map(({ paperId, page, quote, ocr }) => ({ paperId, page, quote, ocr }))
  return {
    text: sources.length
      ? 'Local results. These PDF excerpts match words from your question. Configure OpenAI for a generated answer.'
      : 'Local search found no matching excerpts. Try terms from the PDF, or configure OpenAI for generated answers.',
    sources,
  }
}

interface Finding {
  text: string
  citations: { id: string; quote: string }[]
}

export function formatResearchFindings(answer: unknown, passages: ReadonlyMap<string, Passage>) {
  const findings = (answer as { findings?: unknown })?.findings
  if (!Array.isArray(findings)) return null
  if (findings.length === 0)
    return {
      text: 'The retrieved passages from the selected PDFs do not provide enough evidence to answer this question.',
      sources: [],
    }
  if (findings.length > 6) return null

  const sources: SourceReference[] = []
  const lines: string[] = []
  for (const finding of findings as Finding[]) {
    if (
      typeof finding?.text !== 'string' ||
      !finding.text.trim() ||
      /\[\s*\d+\s*\]/u.test(finding.text) ||
      !Array.isArray(finding.citations) ||
      !finding.citations.length ||
      finding.citations.length > 12
    )
      return null
    const markers = new Set<number>()
    for (const citation of finding.citations) {
      const passage = passages.get(citation?.id)
      const quote = typeof citation?.quote === 'string' ? normalizeEvidence(citation.quote) : ''
      if (!passage || quote.length < 12 || !normalizeEvidence(passage.text).includes(quote)) return null
      const { paperId, page, ocr } = passage
      let index = sources.findIndex(
        (source) => source.paperId === paperId && source.page === page && source.quote === quote,
      )
      if (index < 0) index = sources.push({ paperId, page, quote, ...(ocr ? { ocr } : {}) }) - 1
      markers.add(index + 1)
    }
    lines.push(`${finding.text.trim()} ${[...markers].map((index) => `[${index}]`).join(' ')}`)
  }
  return { text: lines.join('\n\n'), sources }
}
