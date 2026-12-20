import type { Author, CitationStyle, Paper } from '../types/domain'

export const citationStyles: { value: CitationStyle; label: string }[] = [
  { value: 'apa', label: 'APA 7' },
  { value: 'mla', label: 'MLA 9' },
  { value: 'chicago', label: 'Chicago' },
  { value: 'ieee', label: 'IEEE' },
  { value: 'bibtex', label: 'BibTeX' },
]

/** A run of citation text; italic runs are rendered as such on screen and in rich copy. */
export interface Run {
  text: string
  italic?: boolean
}

const initials = (given: string) =>
  given
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((n) => `${n[0]}.`)
    .join(' ')
const inverted = (a: Author) => (a.given ? `${a.family}, ${a.given}` : a.family)
const natural = (a: Author) => [a.given, a.family].filter(Boolean).join(' ')
const period = (s: string) => (/[.?!]$/.test(s) ? s : `${s}.`)
const bibtexEscape = (text: string) =>
  text.replace(/\\/g, '\\textbackslash{}').replace(/([{}#$%&_])/g, '\\$1')

function apaAuthors(list: Author[]) {
  const names = list.map((a) => (a.given ? `${a.family}, ${initials(a.given)}` : a.family))
  if (names.length < 2) return names[0] ?? ''
  if (names.length > 20) return `${names.slice(0, 19).join(', ')}, . . . ${names[names.length - 1]}`
  return `${names.slice(0, -1).join(', ')}, & ${names[names.length - 1]}`
}

function listAuthors(list: Author[], limit: number) {
  const [first, second] = list
  if (!first) return ''
  if (list.length >= limit) return `${inverted(first)}, et al.`
  if (!second) return inverted(first)
  if (list.length === 2) return `${inverted(first)}, and ${natural(second)}`
  const rest = list.slice(1).map(natural)
  return `${inverted(first)}, ${rest.slice(0, -1).join(', ')}, and ${rest[rest.length - 1]}`
}

function ieeeAuthors(list: Author[]) {
  const names = list.map((a) => [initials(a.given), a.family].filter(Boolean).join(' '))
  if (names.length > 6) return `${names[0]} et al.`
  if (names.length < 3) return names.join(' and ')
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`
}

export function bibtexKey(paper: Paper) {
  const word = paper.title.split(/\W+/).find((w) => w.length > 3) ?? 'work'
  return `${paper.authors[0]?.family ?? 'unknown'}${paper.year ?? 'nd'}${word}`
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

function bibtex(p: Paper) {
  const kind =
    p.type === 'journal'
      ? 'article'
      : p.type === 'conference'
        ? 'inproceedings'
        : p.type === 'thesis'
          ? 'phdthesis'
          : 'misc'
  const venueField =
    p.type === 'journal'
      ? 'journal'
      : p.type === 'conference'
        ? 'booktitle'
        : p.type === 'thesis'
          ? 'school'
          : 'howpublished'
  const fields: [string, string | undefined][] = [
    ['title', p.title],
    ['author', p.authors.map(inverted).join(' and ')],
    ['year', p.year?.toString()],
    [venueField, p.venue],
    ['volume', p.volume],
    ['number', p.issue],
    ['pages', p.pages?.replace('–', '--')],
    ['doi', p.doi],
  ]
  const body = fields
    .filter(([, v]) => v)
    .map(([k, v]) => `  ${k} = {${bibtexEscape(v!)}}`)
    .join(',\n')
  return `@${kind}{${bibtexKey(p)},\n${body}\n}`
}

export function formatCitation(p: Paper, style: CitationStyle, index = 1): Run[] {
  const year = p.year?.toString() ?? 'n.d.'
  const doiUrl = p.doi ? `https://doi.org/${p.doi}` : ''
  const runs: Run[] = []
  const add = (text: string, italic = false) => {
    if (text) runs.push({ text, italic })
  }

  switch (style) {
    case 'bibtex':
      add(bibtex(p))
      break
    case 'apa':
      if (p.authors.length) add(`${period(apaAuthors(p.authors))} (${year}). ${period(p.title)} `)
      else add(`${period(p.title)} (${year}). `)
      add(p.venue, true)
      if (p.volume) {
        add(', ')
        add(p.volume, true)
      }
      if (p.issue) add(`(${p.issue})`)
      if (p.pages) add(`, ${p.pages}`)
      if (p.venue) add('.')
      if (doiUrl) add(` ${doiUrl}`)
      break
    case 'mla':
      if (p.authors.length) add(`${period(listAuthors(p.authors, 3))} `)
      add(`“${period(p.title)}” `)
      add(p.venue, true)
      add(
        [
          p.volume && `vol. ${p.volume}`,
          p.issue && `no. ${p.issue}`,
          p.year?.toString(),
          p.pages && `pp. ${p.pages}`,
        ]
          .filter(Boolean)
          .map((s) => `, ${s}`)
          .join(''),
      )
      add('.')
      if (doiUrl) add(` ${doiUrl}.`)
      break
    case 'chicago':
      if (p.authors.length) add(`${period(listAuthors(p.authors, 11))} `)
      add(`${year}. “${period(p.title)}” `)
      add(p.venue, true)
      if (p.volume) add(` ${p.volume}`)
      if (p.issue) add(` (${p.issue})`)
      if (p.pages) add(`${p.volume ? ':' : ','} ${p.pages}`)
      add('.')
      if (doiUrl) add(` ${doiUrl}.`)
      break
    case 'ieee':
      add(`[${index}] `)
      if (p.authors.length) add(`${ieeeAuthors(p.authors)}, `)
      add(`“${p.title},” `)
      add(p.venue, true)
      add(
        [
          p.volume && `vol. ${p.volume}`,
          p.issue && `no. ${p.issue}`,
          p.pages && `pp. ${p.pages}`,
          year,
          p.doi && `doi: ${p.doi}`,
        ]
          .filter(Boolean)
          .map((s) => `, ${s}`)
          .join(''),
      )
      add('.')
      break
  }
  return runs
}

export const runsToText = (runs: Run[]) => runs.map((r) => r.text).join('')
