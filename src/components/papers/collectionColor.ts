import type { Collection, CollectionColor, Id } from '../../types/domain'

export const shade = (color: CollectionColor) => `var(--shade-${color})`

export const collectionOf = (collections: Collection[], id: Id | null) =>
  collections.find((c) => c.id === id) ?? null

export const shadeFor = (collections: Collection[], id: Id | null) => {
  const found = collectionOf(collections, id)
  return found ? shade(found.color) : 'var(--line-strong)'
}
