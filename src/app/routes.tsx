import { LoadingRows } from '../components/ui/Feedback'
import { Page } from '../components/ui/Page'
import { useData } from '../hooks/useData'
import type { Route } from '../hooks/useRouter'
import { AssistantPage } from '../pages/AssistantPage'
import { CitationsPage } from '../pages/CitationsPage'
import { ComparePage } from '../pages/ComparePage'
import { DashboardPage } from '../pages/DashboardPage'
import { FindPapersPage } from '../pages/FindPapersPage'
import { GapAnalysisPage } from '../pages/GapAnalysisPage'
import { LibraryPage } from '../pages/LibraryPage'
import { ReaderPage } from '../pages/ReaderPage'
import { ResearchWorkspacePage } from '../pages/ResearchWorkspacePage'
import { ProposalPage } from '../pages/ProposalPage'
import { RelatedPage } from '../pages/RelatedPage'
import { SettingsPage } from '../pages/SettingsPage'
import { UploadPage } from '../pages/UploadPage'

export function PageView({ route }: { route: Route }) {
  const { loading, error } = useData()
  if (error)
    return (
      <Page>
        <p role="alert" className="text-danger">
          {error}
        </p>
      </Page>
    )
  if (loading)
    return (
      <Page>
        <LoadingRows />
      </Page>
    )

  switch (route.name) {
    case 'library':
      return <LibraryPage />
    case 'upload':
      return <UploadPage />
    case 'find':
      return <FindPapersPage />
    case 'proposal':
      return <ProposalPage key={route.param} idea={route.param} />
    case 'workspace':
      return (
        <ResearchWorkspacePage
          key={route.param}
          initialTab={
            route.param === 'gaps' || route.param === 'matrix' || route.param === 'review'
              ? route.param
              : 'discover'
          }
        />
      )
    case 'reader':
      return (
        <ReaderPage
          key={`${route.param}/${route.page ?? ''}`}
          paperId={route.param}
          initialPage={route.page}
        />
      )
    case 'assistant':
      return <AssistantPage key={route.param} paperId={route.param} />
    case 'related':
      return <RelatedPage key={route.param} paperId={route.param} />
    case 'compare':
      return <ComparePage />
    case 'gaps':
      return <GapAnalysisPage />
    case 'citations':
      return <CitationsPage key={route.param} paperId={route.param} />
    case 'settings':
      return <SettingsPage />
    default:
      return <DashboardPage />
  }
}
