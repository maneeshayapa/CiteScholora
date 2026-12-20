import { ArrowLeft, ExternalLink, FileUp } from 'lucide-react'
import { useRef, useState } from 'react'
import { href } from '../../hooks/useRouter'
import { dataStore } from '../../services'
import { checkPdf } from '../../services/importPaper'
import { doiUrl } from '../../services/onlinePapers'
import type { Collection, Paper } from '../../types/domain'
import { Button, LinkButton } from '../ui/Button'
import { Page } from '../ui/Page'
import { Panel } from '../ui/Panel'
import { PaperInfo } from './PaperInfo'

export function OnlinePaperDetails({ paper, collections }: { paper: Paper; collections: Collection[] }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const attach = async (file: File) => {
    setBusy(true)
    setError('')
    try {
      const warning = await checkPdf(file)
      if (warning) {
        setError(warning)
        return
      }
      await dataStore.papers.attachPdf(paper.id, file)
    } catch {
      setError('The PDF could not be attached. Check that the paper is still in your library and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Page className="max-w-[820px]">
      <LinkButton variant="ghost" icon={ArrowLeft} href={href('library')}>
        Back to library
      </LinkButton>
      <Panel className="mt-4">
        <PaperInfo paper={paper} collections={collections} />
        <div className="space-y-3 border-t border-line p-5">
          <p className="text-sm text-ink-soft">
            {paper.abstract.trim()
              ? 'Attach a copy of this paper to read and highlight it or ask the Assistant about it.'
              : 'No abstract is available in this paper record. Attach a full-text PDF to request an AI-generated, page-cited overview or ask the Assistant questions grounded in the PDF.'}
          </p>
          <div className="flex flex-wrap gap-2">
            {paper.doi && (
              <LinkButton
                href={doiUrl(paper.doi)}
                target="_blank"
                rel="noopener noreferrer"
                icon={ExternalLink}
              >
                Open publisher page
              </LinkButton>
            )}
            <Button icon={FileUp} variant="primary" disabled={busy} onClick={() => input.current?.click()}>
              {busy ? 'Attaching…' : 'Attach PDF'}
            </Button>
            <input
              ref={input}
              type="file"
              accept="application/pdf,.pdf"
              aria-label="Choose PDF attachment"
              hidden
              onChange={(event) => {
                const file = event.currentTarget.files?.[0]
                event.currentTarget.value = ''
                if (file) void attach(file)
              }}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
        </div>
      </Panel>
    </Page>
  )
}
