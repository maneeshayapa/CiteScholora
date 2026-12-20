import { useEffect, useRef, type ReactNode } from 'react'
import type { Route } from '../hooks/useRouter'
import { MobileNav } from './MobileNav'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'

export function AppLayout({ route, children }: { route: Route; children: ReactNode }) {
  const main = useRef<HTMLElement>(null)
  useEffect(() => {
    main.current?.scrollTo(0, 0)
  }, [route.name, route.param])

  return (
    <div className="flex h-dvh overflow-hidden">
      <Sidebar current={route.name} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar current={route.name} />
        <main ref={main} className="min-h-0 flex-1 overflow-y-auto">
          {children}
        </main>
        <MobileNav current={route.name} />
      </div>
    </div>
  )
}
