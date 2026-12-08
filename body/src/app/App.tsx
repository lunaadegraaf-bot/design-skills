import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { ToastHost } from '@/components/ui'
import { useProfile } from '@/db/repo'
import { Splash } from './Splash'
import { OfflineBanner } from './OfflineBanner'

// Elk onderdeel is een eigen bestand dat pas laadt als je het opent.
const loadHomePage = () => import('@/features/dashboard/HomePage')
const loadTrainingPage = () => import('@/features/training/TrainingPage')
const loadNutritionPage = () => import('@/features/nutrition/NutritionPage')
const loadProgressPage = () => import('@/features/progress/ProgressPage')
const loadProfilePage = () => import('@/features/profile/ProfilePage')
const loadShowcasePage = () => import('@/features/showcase/ShowcasePage')
const loadWeekPage = () => import('@/features/dashboard/WeekPage')
const loadOnboardingPage = () => import('@/features/onboarding/OnboardingPage')

const HomePage = lazy(() => loadHomePage().then((m) => ({ default: m.HomePage })))
const TrainingPage = lazy(() => loadTrainingPage().then((m) => ({ default: m.TrainingPage })))
const NutritionPage = lazy(() => loadNutritionPage().then((m) => ({ default: m.NutritionPage })))
const ProgressPage = lazy(() => loadProgressPage().then((m) => ({ default: m.ProgressPage })))
const ProfilePage = lazy(() => loadProfilePage().then((m) => ({ default: m.ProfilePage })))
const ShowcasePage = lazy(() => loadShowcasePage().then((m) => ({ default: m.ShowcasePage })))
const WeekPage = lazy(() => loadWeekPage().then((m) => ({ default: m.WeekPage })))
const OnboardingPage = lazy(() => loadOnboardingPage().then((m) => ({ default: m.OnboardingPage })))

/** Na het opstarten de andere onderdelen alvast laden, zodat tabwissels direct zijn */
function usePreload() {
  useEffect(() => {
    const go = () => [loadHomePage, loadTrainingPage, loadNutritionPage, loadProgressPage, loadProfilePage].forEach((l) => void l())
    const id = setTimeout(go, 1500)
    return () => clearTimeout(id)
  }, [])
}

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
  usePreload()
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
      <OfflineBanner />
      <Suspense fallback={null}>
      <Routes>
        <Route element={<Gate needsProfile={false} />}>
          <Route path="onboarding" element={<OnboardingPage />} />
        </Route>
        <Route element={<Gate needsProfile />}>
          <Route element={<AppShell />}>
            <Route index element={<HomePage />} />
            <Route path="training/*" element={<TrainingPage />} />
            <Route path="voeding/*" element={<NutritionPage />} />
            <Route path="week" element={<WeekPage />} />
            <Route path="voortgang" element={<ProgressPage />} />
            <Route path="profiel" element={<ProfilePage />} />
            <Route path="componenten" element={<ShowcasePage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
