import type { Paper } from '../../types/domain'
import { Select } from '../ui/Field'

export function PaperPicker({
  papers,
  value,
  onChange,
  label,
  placeholder,
  className,
  exclude = [],
}: {
  papers: Paper[]
  value: string
  onChange: (id: string) => void
  label: string
  placeholder?: string
  className?: string
  exclude?: string[]
}) {
  return (
    <Select label={label} value={value} onChange={(e) => onChange(e.target.value)} className={className}>
      {placeholder && <option value="">{placeholder}</option>}
      {papers
        .filter((p) => p.id === value || !exclude.includes(p.id))
        .map((p) => (
          <option key={p.id} value={p.id}>
            {p.title}
          </option>
        ))}
    </Select>
  )
}
