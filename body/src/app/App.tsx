import { useState } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { ToastHost } from '@/components/ui'
import { useProfile } from '@/db/repo'
import { HomePage } from '@/features/dashboard/HomePage'
import { TrainingPage } from '@/features/training/TrainingPage'
import { NutritionPage } from '@/features/nutrition/NutritionPage'
import { ProgressPage } from '@/features/progress/ProgressPage'
import { ProfilePage } from '@/features/profile/ProfilePage'
import { ShowcasePage } from '@/features/showcase/ShowcasePage'
import { OnboardingPage } from '@/features/onboarding/OnboardingPage'
import { Splash } from './Splash'

const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/'

/** Stuurt naar de onboarding zolang er geen profiel is, en daarna nooit meer */
function Gate({ needsProfile }: { needsProfile: boolean }) {
  const profile = useProfile()
  if (profile === undefined) return null // laden
  if (needsProfile && !profile) return <Navigate to="/onboarding" replace />
  if (!needsProfile && profile) return <Navigate to="/" replace />
  return <Outlet />
}

export function App() {
  const [splash, setSplash] = useState(() => !sessionStorage.getItem('body:splash'))
  return (
    <BrowserRouter basename={basename}>
      {splash && (
        <Splash
          onDone={() => {
            sessionStorage.setItem('body:splash', '1')
            setSplash(false)
          }}
        />
      )}
      <ToastHost />
      <Routes>
        <Route element={<Gate needsProfile={false} />}>
          <Route path="onboarding" element={<OnboardingPage />} />
        </Route>
        <Route element={<Gate needsProfile />}>
          <Route element={<AppShell />}>
            <Route index element={<HomePage />} />
            <Route path="training/*" element={<TrainingPage />} />
            <Route path="voeding/*" element={<NutritionPage />} />
            <Route path="voortgang" element={<ProgressPage />} />
            <Route path="profiel" element={<ProfilePage />} />
            <Route path="componenten" element={<ShowcasePage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
