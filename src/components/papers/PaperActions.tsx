import { BookOpen, Network, Quote, Sparkles, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useData } from '../../hooks/useData'
import { href } from '../../hooks/useRouter'
import { useToast } from '../../hooks/useToast'
import { dataStore } from '../../services'
import type { Paper, ReadingStatus } from '../../types/domain'
import { Button, LinkButton } from '../ui/Button'
import { Select } from '../ui/Field'
import { Sheet } from '../ui/Sheet'

export function PaperActions({ paper, onClose }: { paper: Paper | null; onClose: () => void }) {
  const { collections, papers } = useData()
  const toast = useToast()
  const [confirming, setConfirming] = useState(false)
  const current = papers.find((p) => p.id === paper?.id) ?? null
  const close = () => {
    setConfirming(false)
    onClose()
  }

  return (
    <Sheet open={current !== null} onClose={close} title="Paper actions">
      {current && (
        <div className="space-y-4">
          <p className="font-serif font-semibold">{current.title}</p>
          <div className="grid grid-cols-2 gap-2">
            <LinkButton href={href('reader', current.id)} icon={BookOpen} onClick={close}>
              Open
            </LinkButton>
            {current.source.kind === 'imported' && (
              <LinkButton href={href('assistant', current.id)} icon={Sparkles} onClick={close}>
                Ask about it
              </LinkButton>
            )}
            <LinkButton href={href('related', current.id)} icon={Network} onClick={close}>
              Related
            </LinkButton>
            <LinkButton href={href('citations', current.id)} icon={Quote} onClick={close}>
              Cite
            </LinkButton>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Collection"
              value={current.collectionId ?? ''}
              onChange={(e) =>
                void dataStore.papers.update(current.id, { collectionId: e.target.value || null })
              }
            >
              <option value="">Unfiled</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Select
              label="Reading status"
              value={current.status}
              onChange={(e) =>
                void dataStore.papers.update(current.id, { status: e.target.value as ReadingStatus })
              }
            >
              <option value="unread">Not started</option>
              <option value="reading">Reading</option>
              <option value="read">Read</option>
            </Select>
          </div>
          <Button
            variant="danger"
            icon={Trash2}
            className="w-full"
            onClick={() => {
              if (!confirming) return setConfirming(true)
              void dataStore.papers.remove(current.id)
              close()
              toast('Paper removed')
            }}
          >
            {confirming ? 'Confirm: remove paper and its notes' : 'Remove from library'}
          </Button>
        </div>
      )}
    </Sheet>
  )
}
