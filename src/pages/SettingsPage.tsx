import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button, LinkButton } from '../components/ui/Button'
import { Tag } from '../components/ui/Chip'
import { Input, Select } from '../components/ui/Field'
import { Page, PageHeader } from '../components/ui/Page'
import { Panel, SectionHeading } from '../components/ui/Panel'
import { Segmented } from '../components/ui/Segmented'
import { useData } from '../hooks/useData'
import { usePreferences } from '../hooks/usePreferences'
import { href } from '../hooks/useRouter'
import { useToast } from '../hooks/useToast'
import { dataStore } from '../services'
import { platform } from '../services/platform'
import { researchServiceStatus } from '../services/assistantService'
import { citationStyles } from '../services/citationFormatter'
import { plural } from '../services/format'
import type { CitationStyle, ThemePreference } from '../types/domain'

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <SectionHeading title={title} />
      <Panel className="divide-y divide-line">{children}</Panel>
    </section>
  )
}

function Row({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        <p className="max-w-[48ch] text-sm text-ink-soft">{description}</p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">{children}</div>
    </div>
  )
}

export function SettingsPage() {
  const { preferences, update } = usePreferences()
  const { papers } = useData()
  const toast = useToast()
  const [confirming, setConfirming] = useState(false)
  const [backupBusy, setBackupBusy] = useState(false)
  const [restoreFile, setRestoreFile] = useState<File | null>(null)
  const backupInput = useRef<HTMLInputElement>(null)
  const [researchStatus, setResearchStatus] = useState('Checking')
  useEffect(() => {
    const controller = new AbortController()
    void researchServiceStatus(controller.signal)
      .then((status) => {
        if (!controller.signal.aborted) {
          setResearchStatus(
            status === 'openai'
              ? 'OpenAI configured'
              : status === 'local-ai'
                ? 'Local AI ready'
                : 'Local PDF search',
          )
        }
      })
      .catch(() => {})
    return () => controller.abort()
  }, [])

  return (
    <Page className="max-w-[820px]">
      <PageHeader title="Settings" />
      <div className="space-y-8">
        <Group title="Profile and appearance">
          <Row title="Your name" description="Used in the greeting on the home screen.">
            <Input
              aria-label="Your name"
              className="sm:w-60"
              value={preferences.displayName}
              onChange={(e) => update({ displayName: e.target.value })}
            />
          </Row>
          <Row title="Theme" description="System follows your device setting.">
            <Segmented<ThemePreference>
              label="Theme"
              value={preferences.theme}
              onChange={(theme) => update({ theme })}
              options={[
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
                { value: 'system', label: 'System' },
              ]}
            />
          </Row>
          <Row title="Default citation style" description="Applied in the citation manager.">
            <Select
              label="Default citation style"
              className="sm:w-60"
              value={preferences.citationStyle}
              onChange={(e) => update({ citationStyle: e.target.value as CitationStyle })}
            >
              {citationStyles.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Row>
        </Group>

        <Group title="Research assistant">
          <Row
            title="PDF Research Chat"
            description="The installed local AI model generates answers on this device. If you configure OPENAI_API_KEY in .env.research, questions and selected excerpts go to OpenAI."
          >
            <Tag>{researchStatus}</Tag>
          </Row>
          <Row
            title="When answers use OpenAI"
            description="The question and selected PDF excerpts are sent to OpenAI. PDF files and your full library stay on this device. Local PDF search and the installed local model keep processing on this device."
          >
            <Tag>Data use explained</Tag>
          </Row>
        </Group>

        <Group title="Library data">
          <Row
            title="Storage"
            description="Your PDFs, reading progress, annotations and research chats are saved on this device."
          >
            <Tag>Stored locally</Tag>
          </Row>
          <Row
            title="Backup and restore"
            description="Export your library, PDFs, notes, reading progress, conversations and OCR text. The ZIP backup is not encrypted; store it somewhere private. Restoring replaces the current library."
          >
            <Button
              disabled={backupBusy}
              onClick={() => {
                setBackupBusy(true)
                void dataStore
                  .exportBackup()
                  .then(
                    (backup) => {
                      platform.saveFile('citescholora-backup.zip', backup)
                      toast('Library backup downloaded')
                    },
                    () => toast('Could not create a library backup'),
                  )
                  .finally(() => setBackupBusy(false))
              }}
            >
              {backupBusy ? 'Preparing backup…' : 'Export backup'}
            </Button>
            <input
              ref={backupInput}
              type="file"
              accept=".zip,application/zip"
              className="sr-only"
              aria-label="Choose CiteScholora backup file"
              onClick={(event) => {
                event.currentTarget.value = ''
              }}
              onChange={(event) => setRestoreFile(event.target.files?.[0] ?? null)}
            />
            {restoreFile ? (
              <>
                <span className="self-center text-sm">{restoreFile.name}</span>
                <Button
                  variant="danger"
                  disabled={backupBusy}
                  onClick={() => {
                    setBackupBusy(true)
                    void dataStore
                      .importBackup(restoreFile)
                      .then(
                        () => {
                          setRestoreFile(null)
                          toast('Library restored from backup')
                        },
                        (error: unknown) =>
                          toast(error instanceof Error ? error.message : 'Could not restore backup'),
                      )
                      .finally(() => setBackupBusy(false))
                  }}
                >
                  {backupBusy ? 'Restoring…' : 'Replace library'}
                </Button>
                <Button variant="ghost" onClick={() => setRestoreFile(null)}>
                  Cancel
                </Button>
              </>
            ) : (
              <Button disabled={backupBusy} onClick={() => backupInput.current?.click()}>
                Choose backup
              </Button>
            )}
          </Row>
          <Row
            title="Empty the library"
            description={`Removes ${plural(papers.length, 'paper')}, notes, conversations and activity.`}
          >
            {confirming && (
              <Button variant="ghost" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
            )}
            <Button
              variant="danger"
              onClick={() => {
                if (!confirming) return setConfirming(true)
                setConfirming(false)
                void dataStore.clear().then(
                  () => toast('Library emptied'),
                  () => toast('Library could not be emptied'),
                )
              }}
            >
              {confirming ? 'Confirm and empty' : 'Empty library'}
            </Button>
          </Row>
        </Group>

        <Group title="About">
          <Row
            title="CiteScholora 0.1.0"
            description="Think. Research. Discover. An AI-powered academic research companion for students and researchers."
          >
            <LinkButton href={href('welcome')}>Show welcome screen</LinkButton>
          </Row>
        </Group>
      </div>
    </Page>
  )
}
