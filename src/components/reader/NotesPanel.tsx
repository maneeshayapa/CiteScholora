import { Trash2 } from 'lucide-react'
import { useState, type Ref } from 'react'
import { useToast } from '../../hooks/useToast'
import { dataStore } from '../../services'
import type { Annotation, Id } from '../../types/domain'
import { Button, IconButton } from '../ui/Button'
import { swatchOf } from './highlightColors'

export function NotesPanel({
  paperId,
  page,
  annotations,
  onJump,
  inputRef,
}: {
  paperId: Id
  page: number
  annotations: Annotation[]
  onJump: (page: number) => void
  inputRef: Ref<HTMLTextAreaElement>
}) {
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)
  const toast = useToast()
  const sorted = [...annotations].sort((a, b) => a.page - b.page)
  const save = async () => {
    const note = text.trim()
    if (!note || saving) return
    setSaving(true)
    try {
      await dataStore.annotations.add({ paperId, page, quote: '', note, color: 'yellow' })
      setText((current) => (current.trim() === note ? '' : current))
    } catch {
      toast('Note could not be saved')
    } finally {
      setSaving(false)
    }
  }
  return (
    <div className="space-y-4 p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <textarea
          ref={inputRef}
          rows={3}
          aria-label={`New note for page ${page}`}
          placeholder={`Write a note for page ${page}`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full resize-y rounded-control border border-line-strong bg-surface p-3 placeholder:text-ink-faint"
        />
        <Button type="submit" size="sm" variant="primary" disabled={saving || !text.trim()} className="mt-1">
          Save note
        </Button>
      </form>
      {sorted.length === 0 ? (
        <p className="text-ink-faint">No notes or highlights on this paper yet.</p>
      ) : (
        <ul className="space-y-3">
          {sorted.map((a) => (
            <li
              key={a.id}
              className="rounded-control border border-l-4 border-line bg-surface p-3"
              style={{ borderLeftColor: swatchOf(a.color) }}
            >
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onJump(a.page)}
                  className="text-sm font-semibold text-accent hover:underline"
                >
                  Page {a.page}
                </button>
                <IconButton
                  icon={Trash2}
                  label="Delete"
                  className="-my-2 -mr-2"
                  onClick={() =>
                    void dataStore.annotations
                      .remove(a.id)
                      .catch(() => toast('Annotation could not be deleted'))
                  }
                />
              </div>
              {a.quote && (
                <blockquote className="font-serif text-sm leading-6 italic">“{a.quote}”</blockquote>
              )}
              {a.note && <p className="mt-1.5">{a.note}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
