import { useMemo, useSyncExternalStore } from 'react'

/**
 * Small hash router. Hash URLs work from file://, Tauri and Capacitor without
 * any server rewrite rules.
 */
export type RouteName =
  | 'welcome'
  | 'dashboard'
  | 'library'
  | 'upload'
  | 'find'
  | 'proposal'
  | 'workspace'
  | 'reader'
  | 'assistant'
  | 'related'
  | 'compare'
  | 'gaps'
  | 'citations'
  | 'settings'

export interface Route {
  name: RouteName
  param: string | null
  page?: number
}

const names: RouteName[] = [
  'welcome',
  'dashboard',
  'library',
  'upload',
  'find',
  'proposal',
  'workspace',
  'reader',
  'assistant',
  'related',
  'compare',
  'gaps',
  'citations',
  'settings',
]

export const href = (name: RouteName, param?: string) =>
  `#/${name === 'dashboard' ? '' : name}${param ? `/${encodeURIComponent(param)}` : ''}`

export const readerPageHref = (paperId: string, page: number) => `${href('reader', paperId)}/${page}`

export function navigate(name: RouteName, param?: string) {
  window.location.hash = href(name, param)
}

const subscribe = (listener: () => void) => {
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  return useMemo(() => {
    const [first, param, pageSegment] = hash.replace(/^#\/?/, '').split('/')
    const page = Number(pageSegment)
    return {
      name: names.find((n) => n === first) ?? 'dashboard',
      param: param ? decodeURIComponent(param) : null,
      page: first === 'reader' && Number.isSafeInteger(page) && page > 0 ? page : undefined,
    }
  }, [hash])
}
