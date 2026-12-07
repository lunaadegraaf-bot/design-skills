import { useState } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { HomePage } from '@/features/dashboard/HomePage'
import { TrainingPage } from '@/features/training/TrainingPage'
import { NutritionPage } from '@/features/nutrition/NutritionPage'
import { ProgressPage } from '@/features/progress/ProgressPage'
import { ProfilePage } from '@/features/profile/ProfilePage'
import { ShowcasePage } from '@/features/showcase/ShowcasePage'
import { Splash } from './Splash'

export function App() {
  const [splash, setSplash] = useState(() => !sessionStorage.getItem('body:splash'))
  return (
    <BrowserRouter>
      {splash && (
        <Splash
          onDone={() => {
            sessionStorage.setItem('body:splash', '1')
            setSplash(false)
          }}
        />
      )}
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="training/*" element={<TrainingPage />} />
          <Route path="voeding/*" element={<NutritionPage />} />
          <Route path="voortgang" element={<ProgressPage />} />
          <Route path="profiel" element={<ProfilePage />} />
          <Route path="componenten" element={<ShowcasePage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
