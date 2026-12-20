import { ArrowUp } from 'lucide-react'
import { useState } from 'react'

export function Composer({
  onSend,
  disabled,
  placeholder,
}: {
  onSend: (text: string) => void
  disabled: boolean
  placeholder: string
}) {
  const [text, setText] = useState('')
  const submit = () => {
    if (!text.trim() || disabled) return
    onSend(text)
    setText('')
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      className="flex items-end gap-2 rounded-panel border border-line-strong bg-surface p-2 focus-within:border-accent"
    >
      <textarea
        rows={2}
        aria-label="Your question"
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            submit()
          }
        }}
        className="max-h-40 min-w-0 flex-1 resize-none bg-transparent px-2 py-1 outline-none placeholder:text-ink-faint"
      />
      <button
        type="submit"
        aria-label="Send question"
        disabled={disabled || !text.trim()}
        className="flex size-10 shrink-0 items-center justify-center rounded-control bg-accent text-on-accent disabled:opacity-40"
      >
        <ArrowUp size={18} aria-hidden />
      </button>
    </form>
  )
}
