import { Moon, Sun, Upload } from 'lucide-react'
import { useState } from 'react'
import { LogoMark } from '../components/brand/Logo'
import { IconButton, LinkButton } from '../components/ui/Button'
import { SearchInput } from '../components/ui/Field'
import { usePreferences } from '../hooks/usePreferences'
import { href, navigate, type RouteName } from '../hooks/useRouter'
import { setLibraryQuery, useLibraryQuery } from '../hooks/useLibraryQuery'
import { allItems } from './navigation'

export function TopBar({ current }: { current: RouteName }) {
  const { resolvedTheme, update } = usePreferences()
  const query = useLibraryQuery()
  const [draft, setDraft] = useState('')
  const title = allItems.find((i) => i.route === current)?.label

  return (
    <header className="safe-top shrink-0 border-b border-line bg-surface">
      <div className="flex h-16 items-center gap-3 px-4 lg:px-10">
        <a href={href('dashboard')} aria-label="CiteScholora home" className="lg:hidden">
          <LogoMark size={30} />
        </a>
        <p className="truncate font-serif text-lg font-semibold lg:hidden">{title}</p>
        {current !== 'library' && (
          <form
            role="search"
            className="hidden w-full max-w-md lg:block"
            onSubmit={(e) => {
              e.preventDefault()
              setLibraryQuery(draft || query)
              setDraft('')
              navigate('library')
            }}
          >
            <SearchInput
              label="Search library"
              placeholder="Search your library and press Enter"
              value={draft}
              onChange={setDraft}
            />
          </form>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          <IconButton
            icon={resolvedTheme === 'dark' ? Sun : Moon}
            label={resolvedTheme === 'dark' ? 'Use light theme' : 'Use dark theme'}
            onClick={() => update({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' })}
          />
          {current !== 'upload' && (
            <LinkButton
              href={href('upload')}
              variant="primary"
              size="sm"
              icon={Upload}
              className="max-sm:w-10 max-sm:px-0"
              aria-label="Upload papers"
            >
              <span className="max-sm:hidden">Upload</span>
            </LinkButton>
          )}
        </div>
      </div>
    </header>
  )
}
