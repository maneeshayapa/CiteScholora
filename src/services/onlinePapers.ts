import type { Author, NewPaper, PublicationType } from '../types/domain'

export type OnlinePaper = Pick<
  NewPaper,
  'title' | 'authors' | 'year' | 'venue' | 'type' | 'volume' | 'issue' | 'pages' | 'abstract' | 'keywords'
> & {
  doi: string
}

const types: Record<string, PublicationType> = {
  'journal-article': 'journal',
  'proceedings-article': 'conference',
  'posted-content': 'preprint',
  dissertation: 'thesis',
}

export function normalizeDoi(input: string) {
  const stripped = input.trim().replace(/^(?:doi:\s*|https?:\/\/(?:dx\.)?doi\.org\/)/i, '')
  let decoded = stripped
  try {
    decoded = decodeURIComponent(stripped)
  } catch {
    /* Some DOIs contain literal percent signs. */
  }
  return /^10\.\d{4,}\/\S+$/u.test(decoded) ? decoded : undefined
}

export const doiUrl = (doi: string) => `https://doi.org/${doi.split('/').map(encodeURIComponent).join('/')}`

const first = (values: unknown) => (Array.isArray(values) && typeof values[0] === 'string' ? values[0] : '')
const value = (text: unknown) => (typeof text === 'string' ? text.trim() : '')

function plainText(text: string) {
  const template = document.createElement('template')
  template.innerHTML = text.replace(/<[^>]+>/g, ' ')
  return template.content.textContent?.replace(/\s+/g, ' ').trim() ?? ''
}

function fromCrossref(record: Record<string, unknown>): OnlinePaper | null {
  if (!record || typeof record !== 'object') return null
  const doi = normalizeDoi(value(record.DOI))
  const title = plainText(first(record.title))
  if (!doi || !title) return null
  const authors: Author[] = Array.isArray(record.author)
    ? record.author.flatMap((author) => {
        const family = value(author?.family) || value(author?.name)
        const given = value(author?.given)
        return family || given ? [{ family, given }] : []
      })
    : []
  const date = (record.published ?? record.issued) as { 'date-parts'?: number[][] } | undefined
  const year = date?.['date-parts']?.[0]?.[0]
  return {
    doi,
    title,
    authors,
    year: Number.isInteger(year) ? year! : null,
    venue: plainText(first(record['container-title'])),
    type: types[value(record.type)] ?? 'unknown',
    volume: value(record.volume) || undefined,
    issue: value(record.issue) || undefined,
    pages: value(record.page) || undefined,
    abstract: plainText(value(record.abstract)),
    keywords: Array.isArray(record.subject) ? [...new Set(record.subject.map(value).filter(Boolean))] : [],
  }
}

async function fetchCrossref(url: URL, signal: AbortSignal) {
  const request = () => fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]) })
  let response: Response
  try {
    response = await request()
  } catch (error) {
    if (signal.aborted) throw error
    return request()
  }
  return [502, 503, 504].includes(response.status) ? request() : response
}

export async function searchOnlinePapers(query: string, signal: AbortSignal, offset = 0) {
  const doi = normalizeDoi(query)
  const url = new URL('https://api.crossref.org/works')
  const pageSize = 15
  if (doi) url.pathname += `/${doi.split('/').map(encodeURIComponent).join('/')}`
  else {
    url.searchParams.set('query.bibliographic', query)
    url.searchParams.set(
      'filter',
      'type:journal-article,type:proceedings-article,type:posted-content,type:dissertation',
    )
    url.searchParams.set('rows', String(pageSize))
    url.searchParams.set('offset', String(offset))
  }
  const response = await fetchCrossref(url, signal)
  if (doi && response.status === 404) return { papers: [], nextOffset: null }
  if (!response.ok)
    throw new Error(
      response.status === 429
        ? 'Crossref is busy. Try again in a moment.'
        : 'Crossref search is unavailable. Try again.',
    )
  const { message } = await response.json()
  const records = doi ? [message] : message.items
  const papers: OnlinePaper[] = records.map(fromCrossref).filter(Boolean)
  const nextOffset =
    !doi && records.length === pageSize && offset + pageSize < Math.min(message['total-results'], 10000)
      ? offset + pageSize
      : null
  return { papers, nextOffset }
}

export function paperFromOnline(result: OnlinePaper): NewPaper {
  return {
    ...result,
    methods: [],
    collectionId: null,
    status: 'unread',
    favourite: false,
    pageCount: null,
    currentPage: 1,
    addedAt: new Date().toISOString(),
    openedAt: null,
    source: { kind: 'online' },
  }
}
