import type { Paper } from '../types/domain'

/** Deterministic metadata analysis. No AI is involved, and the UI says so. */
export interface RelatedPaper {
  paper: Paper
  sharedKeywords: string[]
  sharedMethods: string[]
  sharedTitleTerms: string[]
  /** Weighted term overlap, 0 to 1. */
  score: number
}

const terms = (p: Paper) => new Set([...p.keywords, ...p.methods])
const genericWords = new Set(
  'about analysis article based conclusion data effect effects evaluation final introduction investigation journal literature method methods new paper study studies report proposal research result results review document version with using toward towards from into across other which their this that'.split(
    ' ',
  ),
)
const titleTerms = (title: string) =>
  new Set((title.toLowerCase().match(/\p{L}{3,}/gu) ?? []).filter((word) => !genericWords.has(word)))

export function relatedSearchTopic(paper: Paper) {
  const title = paper.title.replace(/[_-]+/g, ' ').trim()
  if (titleTerms(title).size >= 2) return title.slice(0, 240)
  return paper.keywords.slice(0, 6).join(' ').slice(0, 240)
}

export function findRelated(seed: Paper, library: Paper[]): RelatedPaper[] {
  const mine = terms(seed)
  const title = titleTerms(seed.title)
  return library
    .filter((p) => p.id !== seed.id)
    .map((paper) => {
      const theirs = terms(paper)
      const shared = [...theirs].filter((t) => mine.has(t))
      const union = new Set([...mine, ...theirs]).size
      const otherTitle = titleTerms(paper.title)
      const sharedTitleTerms = [...otherTitle].filter((word) => title.has(word))
      const titleOverlap =
        sharedTitleTerms.length >= 2 ? sharedTitleTerms.length / new Set([...title, ...otherTitle]).size : 0
      return {
        paper,
        sharedKeywords: paper.keywords.filter((k) => seed.keywords.includes(k)),
        sharedMethods: paper.methods.filter((m) => seed.methods.includes(m)),
        sharedTitleTerms,
        score: Math.max(union ? shared.length / union : 0, titleOverlap),
      }
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
}

export interface CoverageMatrix {
  topics: string[]
  methods: string[]
  /** cells[topic][method] lists the papers that combine both. */
  cells: Paper[][][]
}

const mostCommon = (values: string[], limit: number) => {
  const counts = new Map<string, number>()
  values.forEach((v) => counts.set(v, (counts.get(v) ?? 0) + 1))
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([v]) => v)
}

export function buildCoverage(papers: Paper[], topicLimit = 7, methodLimit = 5): CoverageMatrix {
  const topics = mostCommon(
    papers.flatMap((p) => p.keywords),
    topicLimit,
  )
  const methods = mostCommon(
    papers.flatMap((p) => p.methods),
    methodLimit,
  )
  return {
    topics,
    methods,
    cells: topics.map((t) =>
      methods.map((m) => papers.filter((p) => p.keywords.includes(t) && p.methods.includes(m))),
    ),
  }
}
