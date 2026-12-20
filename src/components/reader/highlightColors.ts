import type { HighlightColor } from '../../types/domain'

export const highlightColors: { value: HighlightColor; label: string; swatch: string }[] = [
  { value: 'yellow', label: 'Yellow', swatch: '#f4d35e' },
  { value: 'teal', label: 'Teal', swatch: '#9fe0d6' },
  { value: 'rose', label: 'Rose', swatch: '#f5bcd3' },
]

export const swatchOf = (color: HighlightColor) => highlightColors.find((c) => c.value === color)!.swatch
