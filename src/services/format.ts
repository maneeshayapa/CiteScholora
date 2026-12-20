import type { Paper } from '../types/domain'

export function authorLine(paper: Pick<Paper, 'authors'>) {
  const [first, second] = paper.authors
  if (!first) return 'Authors not recorded'
  const name = first.family || first.given
  if (paper.authors.length === 1) return name
  if (paper.authors.length === 2 && second) return `${name} and ${second.family || second.given}`
  return `${name} et al.`
}

export function relativeDate(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 14) return `${days} days ago`
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

export const fileSize = (bytes: number) =>
  bytes < 1_048_576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1_048_576).toFixed(1)} MB`

export const progressOf = (p: Paper) =>
  p.status === 'read' ? 1 : p.status === 'unread' || !p.pageCount ? 0 : p.currentPage / p.pageCount

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
