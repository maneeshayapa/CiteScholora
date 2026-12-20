import type { Run } from '../../services/citationFormatter'

export function CitationText({ runs, mono }: { runs: Run[]; mono?: boolean }) {
  if (mono)
    return (
      <pre className="overflow-x-auto font-mono text-sm leading-6">{runs.map((r) => r.text).join('')}</pre>
    )
  return (
    <p className="pl-8 -indent-8 font-serif leading-8 break-words">
      {runs.map((r, i) => (r.italic ? <em key={i}>{r.text}</em> : <span key={i}>{r.text}</span>))}
    </p>
  )
}
