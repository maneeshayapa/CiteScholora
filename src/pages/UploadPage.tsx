import { CircleAlert, CircleCheck, FileText, Search, X } from 'lucide-react'
import { useState } from 'react'
import { FileDropzone } from '../components/papers/FileDropzone'
import { Button, IconButton, LinkButton } from '../components/ui/Button'
import { Notice } from '../components/ui/Feedback'
import { Input, Select } from '../components/ui/Field'
import { Page, PageHeader } from '../components/ui/Page'
import { Panel, SectionHeading } from '../components/ui/Panel'
import { useData } from '../hooks/useData'
import { href } from '../hooks/useRouter'
import { uploadQueue, useUploadQueue } from '../hooks/useUploadQueue'
import { dataStore } from '../services'
import { fileSize, plural } from '../services/format'
import { paperFromFile } from '../services/importPaper'
import type { Paper } from '../types/domain'

export function UploadPage() {
  const { collections, papers } = useData()
  const queue = useUploadQueue()
  const [collectionId, setCollectionId] = useState('')
  const [addedIds, setAddedIds] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const ready = queue.filter((q) => !q.error)
  const added = addedIds.map((id) => papers.find((p) => p.id === id)).filter((p): p is Paper => Boolean(p))

  const addAll = async () => {
    setBusy(true)
    setError('')
    try {
      for (const item of ready) {
        const paper = await dataStore.papers.add(
          paperFromFile(item.file, item.title, collectionId || null),
          item.file,
        )
        setAddedIds((ids) => [paper.id, ...ids])
        uploadQueue.remove([item.id])
      }
    } catch {
      setError('The remaining PDFs could not be saved. Check available device storage and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Page className="max-w-[900px]">
      <PageHeader
        title="Upload research papers"
        description="Choose PDFs, check their titles and file them into a collection."
        actions={
          <LinkButton href={href('find')} icon={Search}>
            Find papers online
          </LinkButton>
        }
      />
      <FileDropzone onFiles={(files) => void uploadQueue.add(files)} />
      <Notice className="mt-4">
        Files are saved in this app on this device. Authors, year and abstract are not extracted yet.
      </Notice>
      {error && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {error}
        </p>
      )}

      {queue.length > 0 && (
        <section className="mt-8" aria-label="Files to add">
          <SectionHeading title={`Ready to add (${ready.length})`} />
          <Panel>
            <ul className="divide-y divide-line">
              {queue.map((q) => (
                <li key={q.id} className="flex items-start gap-3 p-4">
                  {q.error ? (
                    <CircleAlert size={20} className="mt-2.5 shrink-0 text-danger" aria-hidden />
                  ) : (
                    <FileText size={20} className="mt-2.5 shrink-0 text-accent" aria-hidden />
                  )}
                  <div className="min-w-0 flex-1">
                    {q.error ? (
                      <p className="pt-2 font-semibold break-words">{q.file.name}</p>
                    ) : (
                      <Input
                        aria-label={`Title for ${q.file.name}`}
                        value={q.title}
                        onChange={(e) => uploadQueue.rename(q.id, e.target.value)}
                      />
                    )}
                    <p className={q.error ? 'text-sm text-danger' : 'mt-1 truncate text-sm text-ink-faint'}>
                      {q.error ?? `${q.file.name}, ${fileSize(q.file.size)}`}
                    </p>
                  </div>
                  <IconButton
                    icon={X}
                    label={`Remove ${q.file.name}`}
                    onClick={() => uploadQueue.remove([q.id])}
                  />
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-3 border-t border-line p-4 sm:flex-row sm:justify-end">
              <Select
                label="Add to collection"
                value={collectionId}
                onChange={(e) => setCollectionId(e.target.value)}
                className="sm:w-56"
              >
                <option value="">Unfiled</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
              <Button variant="primary" disabled={busy || ready.length === 0} onClick={() => void addAll()}>
                {busy ? 'Adding…' : `Add ${plural(ready.length, 'paper')}`}
              </Button>
            </div>
          </Panel>
        </section>
      )}

      {added.length > 0 && (
        <section className="mt-8" aria-label="Added papers">
          <SectionHeading title="Added to library" />
          <Panel>
            <ul className="divide-y divide-line">
              {added.map((p) => (
                <li key={p.id} className="flex items-center gap-3 p-4">
                  <CircleCheck size={20} className="shrink-0 text-accent" aria-hidden />
                  <span className="min-w-0 flex-1 truncate font-serif font-semibold">{p.title}</span>
                  <LinkButton href={href('reader', p.id)} size="sm">
                    Read
                  </LinkButton>
                </li>
              ))}
            </ul>
          </Panel>
        </section>
      )}
    </Page>
  )
}
