import { FileUp } from 'lucide-react'
import { useRef, useState } from 'react'
import { cx } from '../ui/cx'

export function FileDropzone({ onFiles, compact }: { onFiles: (files: File[]) => void; compact?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          onFiles([...e.dataTransfer.files])
        }}
        className={cx(
          'flex w-full items-center justify-center rounded-panel border-2 border-dashed text-center transition-colors',
          over ? 'border-accent bg-accent-soft' : 'border-line-strong bg-surface hover:border-accent',
          compact ? 'gap-3 px-4 py-5' : 'flex-col gap-3 px-6 py-14',
        )}
      >
        <FileUp size={compact ? 22 : 34} className="shrink-0 text-accent" aria-hidden />
        <span className={compact ? 'text-left' : ''}>
          <span className={cx('block font-semibold', !compact && 'font-serif text-xl')}>
            {compact ? 'Upload a paper' : 'Drop PDF papers here'}
          </span>
          <span className="block text-sm text-ink-soft">
            {compact
              ? 'Drop a PDF or browse files'
              : 'or select to browse your files. PDF only, up to 50 MB each.'}
          </span>
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        hidden
        onChange={(e) => {
          onFiles([...(e.target.files ?? [])])
          e.target.value = ''
        }}
      />
    </>
  )
}
