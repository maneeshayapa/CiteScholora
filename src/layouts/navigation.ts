import {
  BookOpen,
  Columns3,
  FilePenLine,
  LayoutDashboard,
  Library,
  Network,
  Quote,
  Search,
  Settings,
  Sparkles,
  Telescope,
  Upload,
  type LucideIcon,
} from 'lucide-react'
import type { RouteName } from '../hooks/useRouter'

export interface NavItem {
  route: RouteName
  label: string
  icon: LucideIcon
}

export const navGroups: { title: string; items: NavItem[] }[] = [
  {
    title: 'Workspace',
    items: [
      { route: 'dashboard', label: 'Home', icon: LayoutDashboard },
      { route: 'library', label: 'Library', icon: Library },
      { route: 'find', label: 'Find papers online', icon: Search },
      { route: 'upload', label: 'Upload papers', icon: Upload },
      { route: 'reader', label: 'Reader', icon: BookOpen },
      { route: 'assistant', label: 'Assistant', icon: Sparkles },
      { route: 'workspace', label: 'ResearchLens AI', icon: Telescope },
      { route: 'proposal', label: 'Research proposal', icon: FilePenLine },
    ],
  },
  {
    title: 'Analyse',
    items: [
      { route: 'related', label: 'Related research', icon: Network },
      { route: 'compare', label: 'Compare papers', icon: Columns3 },
      { route: 'gaps', label: 'Research gaps', icon: Telescope },
      { route: 'citations', label: 'Citations', icon: Quote },
    ],
  },
]

export const settingsItem: NavItem = { route: 'settings', label: 'Settings', icon: Settings }

export const allItems = [...navGroups.flatMap((g) => g.items), settingsItem]

export const mobileRoutes: RouteName[] = ['dashboard', 'library', 'assistant', 'citations']
