import { useEffect } from 'react'
import { DataProvider } from '../hooks/useData'
import { PreferencesProvider, usePreferences } from '../hooks/usePreferences'
import { navigate, useRoute } from '../hooks/useRouter'
import { ToastProvider } from '../hooks/useToast'
import { AppLayout } from '../layouts/AppLayout'
import { OnboardingPage } from '../pages/OnboardingPage'
import { PageView } from './routes'

function Shell() {
  const route = useRoute()
  const { preferences } = usePreferences()

  useEffect(() => {
    if (!preferences.onboarded && route.name !== 'welcome' && window.location.hash === '') navigate('welcome')
  }, [preferences.onboarded, route.name])

  if (route.name === 'welcome') return <OnboardingPage />
  return (
    <AppLayout route={route}>
      <PageView route={route} />
    </AppLayout>
  )
}

export function App() {
  return (
    <PreferencesProvider>
      <DataProvider>
        <ToastProvider>
          <Shell />
        </ToastProvider>
      </DataProvider>
    </PreferencesProvider>
  )
}
