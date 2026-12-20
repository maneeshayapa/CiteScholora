import type { Paper, SourceReference } from '../types/domain'
import { authorLine } from './format'
import { visitPaperEvidence } from './paperEvidence'
import { normalizeEvidence, type Passage } from './researchEvidence'
import type { WordParagraph } from './wordDocuments'

export const evidenceFields = ['Aim', 'Methods', 'Findings', 'Limitations'] as const
export type EvidenceField = (typeof evidenceFields)[number]
export type Evidence = SourceReference & { quote: string }
export interface PaperReview {
  paperId: string
  evidence: Partial<Record<EvidenceField, Evidence[]>>
  designs: string[]
  error?: string
}
export interface ResearchGap {
  id: string
  title: string
  question: string
  searchTerms: string
  design: string
  evidence: Evidence[]
}

const patterns: Record<EvidenceField, RegExp[]> = {
  Aim: [
    /\b(?:research question|objective|aim|purpose) (?:is|was|of|to)\b/i,
    /\b(?:this study|we) (?:aim|aimed|investigate|investigated|examine|examined|seek|sought)\b/i,
  ],
  Methods: [
    /\b(?:we|this study) (?:used|conducted|employed|recruited|randomly assigned|surveyed|interviewed|analyzed|analysed)\b/i,
    /\b(?:participants were|sample (?:included|consisted of)|methodology|study design|data were collected)\b/i,
  ],
  Findings: [
    /\b(?:we found|results? (?:showed|indicated|revealed|suggested)|findings? (?:showed|indicated|revealed|suggested))\b/i,
    /\b(?:associated with|no significant|statistically significant|confidence interval)\b/i,
  ],
  Limitations: [
    /\b(?:limitation(?:s)? (?:include|included|is|are|was|were|of)|limited by|future (?:research|studies|work) should|cannot be generalized|cannot be generalised)\b/i,
    /\b(?:small sample size|selection bias|limited generalizability|limited generalisability|reliance on self.report)\b/i,
  ],
}

const studyDesigns: [string, RegExp][] = [
  ['Randomized trial', /\brandomi[sz]ed (?:controlled )?(?:trial|experiment)|\brandomly assigned\b/i],
  ['Cross-sectional', /\bcross.sectional\b/i],
  ['Longitudinal', /\blongitudinal\b/i],
  ['Qualitative interviews', /\bqualitative interview|semi.structured interview/i],
  ['Survey', /\b(?:we (?:used|conducted) a survey|we surveyed|questionnaire (?:was|were)|survey design)\b/i],
  ['Systematic review', /\bsystematic (?:literature )?review\b/i],
  ['Meta-analysis', /\bmeta.analysis\b/i],
  ['Case study', /\bcase stud(?:y|ies)\b/i],
]

const sortByEvidence = (a: { score: number }, b: { score: number }) => b.score - a.score
const sectionHeadings: Record<EvidenceField, RegExp> = {
  Aim: /^(?:aims?|purpose|research objectives?|research questions?)$/i,
  Methods: /^(?:materials and methods|methods?|methodology|study design)$/i,
  Findings: /^(?:results|findings)$/i,
  Limitations: /^(?:study )?limitations(?: and future (?:research|work))?$/i,
}

function sentences(page: Passage) {
  return normalizeEvidence(page.text)
    .split(/(?<=[.!?])\s+(?=[\p{Lu}\d\u201c"\[])/u)
    .map((quote) => quote.trim())
    .filter((quote) => quote.length >= 24 && quote.length <= 650)
}

export async function reviewPapers(
  papers: Paper[],
  signal: AbortSignal,
  onProgress?: (status: string) => void,
) {
  const reviews: PaperReview[] = []
  for (const paper of papers) {
    signal.throwIfAborted()
    const candidates = new Map<EvidenceField, (Evidence & { score: number })[]>()
    try {
      await visitPaperEvidence(
        paper,
        (page) => {
          let section: EvidenceField | undefined
          const explicit = new Map<string, EvidenceField>()
          let lines: string[] = []
          const flush = () => {
            if (section && lines.length) {
              for (const quote of sentences({ ...page, text: lines.join(' ') })) explicit.set(quote, section)
            }
            lines = []
          }
          for (const line of page.text.split('\n')) {
            const heading = line
              .trim()
              .replace(/^\d+(?:\.\d+)*[.)]?\s+/, '')
              .replace(/:$/, '')
            const next = evidenceFields.find((field) => sectionHeadings[field].test(heading))
            if (
              next ||
              /^(?:discussion|conclusions?|references|bibliography|acknowledgments?)$/i.test(heading)
            ) {
              flush()
              section = next
            } else if (section) lines.push(line)
          }
          flush()
          for (const quote of new Set([...explicit.keys(), ...sentences(page)])) {
            for (const field of evidenceFields) {
              const rank = patterns[field].findIndex((pattern) => pattern.test(quote))
              if (rank < 0 && explicit.get(quote) !== field) continue
              const previous = candidates.get(field) ?? []
              if (previous.some((evidence) => evidence.quote === quote)) continue
              previous.push({
                paperId: page.paperId,
                page: page.page,
                quote,
                ocr: page.ocr,
                score: (rank < 0 ? 1 : 3 - rank) + Number(explicit.get(quote) === field),
              })
              candidates.set(field, previous.sort(sortByEvidence).slice(0, 3))
            }
          }
        },
        signal,
        onProgress,
      )
      const evidence = Object.fromEntries(candidates) as PaperReview['evidence']
      const methodText = evidence.Methods?.map((item) => item.quote).join(' ') ?? ''
      reviews.push({
        paperId: paper.id,
        evidence,
        designs: studyDesigns.filter(([, pattern]) => pattern.test(methodText)).map(([name]) => name),
      })
    } catch (error) {
      signal.throwIfAborted()
      reviews.push({
        paperId: paper.id,
        evidence: {},
        designs: [],
        error: error instanceof Error ? error.message : 'Could not read this file.',
      })
    }
  }
  return reviews
}

export function compareDesigns(reviews: PaperReview[]) {
  const groups = new Map<string, Evidence[]>()
  for (const review of reviews) {
    for (const [name, pattern] of studyDesigns) {
      const matching = review.evidence.Methods?.find((item) => pattern.test(item.quote))
      if (matching) groups.set(name, [...(groups.get(name) ?? []), matching])
    }
  }
  return [...groups].map(([design, evidence]) => ({ design, evidence }))
}

const gapTypes = [
  {
    id: 'population',
    title: 'Broader population or setting',
    pattern:
      /\b(?:small sample|single (?:centre|center|site|institution|country)|generali[sz](?:ability|ed)|sample size|homogeneous|restricted to)\b/i,
    terms: 'population multisite generalizability',
    validation:
      /\b(?:multiple sites|multi.site|diverse (?:population|sample)|larger sample|(?:three|four|five|several) sites)\b/i,
    question: 'Would the reported findings hold in a larger, more diverse population or another setting?',
    design:
      'Plan a multi-site replication using the original outcome measures. Compare results by site and participant group.',
  },
  {
    id: 'follow-up',
    title: 'Longer follow-up',
    pattern: /\b(?:follow.up|short.term|long.term|cross.sectional|longer period|time horizon)\b/i,
    terms: 'longitudinal follow-up',
    validation: /\b(?:longitudinal|follow.up at|measured after|months after)\b/i,
    question: 'Do the reported effects persist after a longer follow-up period?',
    design: 'Plan a longitudinal study with baseline and follow-up measurements using the same outcomes.',
  },
  {
    id: 'causality',
    title: 'Stronger causal evidence',
    pattern:
      /\b(?:causal|confound|selection bias|no control|lack(?:ed|ing)? (?:a )?control|observational)\b/i,
    terms: 'controlled trial causal effect confounding',
    validation: /\b(?:randomi[sz]ed|comparison group|control group|adjusted for)\b/i,
    question: 'Does the reported association persist under a design that better controls confounding?',
    design:
      'Compare an intervention and comparison group where feasible. Specify the confounders, primary outcome and analysis before collecting data.',
  },
  {
    id: 'measurement',
    title: 'Independent measurement',
    pattern: /\b(?:self.report|recall bias|measurement error|response bias|self.selected)\b/i,
    terms: 'measurement validation objective measures',
    validation: /\b(?:objective measure|validated instrument|independent measure|measurement agreement)\b/i,
    question: 'Do independent measurements reproduce the findings obtained with the original measure?',
    design:
      'Collect both the original measure and an independent outcome measure, then test their agreement.',
  },
]

export function findResearchGaps(reviews: PaperReview[]): ResearchGap[] {
  const limitations = reviews.flatMap((review) => review.evidence.Limitations ?? [])
  const gaps = gapTypes.flatMap((type) => {
    const evidence = limitations.filter(({ quote }) => type.pattern.test(quote))
    if (!evidence.length) return []
    const { id, title, terms, question, design } = type
    return [{ id, title, searchTerms: terms, question, design, evidence }]
  })
  const other = limitations.filter((item) => !gaps.some((gap) => gap.evidence.includes(item)))
  if (other.length)
    gaps.push({
      id: 'reported',
      title: 'Test an author-reported limitation',
      searchTerms: '',
      question:
        'Which reported limitation can be resolved in a follow-up study, and would resolving it change the findings?',
      design:
        'Choose one specific limitation, change that part of the original design, and compare the results using the same outcomes.',
      evidence: other,
    })
  const comparable = compareDesigns(reviews)
  const designEvidence = comparable.flatMap(({ evidence }) => evidence)
  if (comparable.length > 1 && new Set(designEvidence.map(({ paperId }) => paperId)).size > 1) {
    gaps.push({
      id: 'design-comparability',
      title: 'Compare results across study designs',
      searchTerms: 'shared outcomes comparative study research design',
      question:
        'For studies with a shared outcome, do the findings hold when different study designs use the same measures?',
      design:
        'Select a shared outcome and compare its measurement across the reported designs before planning a replication.',
      evidence: designEvidence.slice(0, 6),
    })
  }
  return gaps
}

export function gapEvidenceToReview(gap: ResearchGap, reviews: PaperReview[]) {
  const scope = new Set(gap.evidence.map((source) => source.paperId))
  const criterion = gapTypes.find((type) => type.id === gap.id)?.validation
  if (!criterion) return []
  return reviews
    .filter((review) => !scope.has(review.paperId))
    .flatMap((review) => [...(review.evidence.Methods ?? []), ...(review.evidence.Findings ?? [])])
    .filter(({ quote }) => criterion.test(quote))
    .slice(0, 6)
}

export function literatureDraft(
  reviews: PaperReview[],
  papers: Paper[],
): (WordParagraph & { sources?: Evidence[] })[] {
  const cite = (source: Evidence) => {
    const paper = papers.find((item) => item.id === source.paperId)
    return `(${paper ? authorLine(paper) : 'Source'}, ${paper?.year ?? 'n.d.'}, PDF p. ${source.page})`
  }
  const draft: (WordParagraph & { sources?: Evidence[] })[] = []
  const designs = compareDesigns(reviews)
  if (designs.length) {
    draft.push({ text: 'Methods across studies', style: 'Heading1' })
    for (const { design, evidence } of designs) {
      draft.push({
        text: `${design} was identified in ${evidence.length} reviewed ${evidence.length === 1 ? 'paper' : 'papers'}. ${evidence.map(cite).join(' ')}`,
        sources: evidence,
      })
    }
  }
  for (const field of ['Findings', 'Limitations'] as const) {
    const statements = reviews.flatMap((review) => (review.evidence[field] ?? []).slice(0, 1))
    if (!statements.length) continue
    draft.push({
      text: field === 'Findings' ? 'Reported findings' : 'Reported limitations',
      style: 'Heading1',
    })
    for (const source of statements)
      draft.push({ text: `“${source.quote}” ${cite(source)}`, sources: [source] })
  }
  return draft
}
