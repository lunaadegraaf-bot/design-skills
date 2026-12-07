import { Suspense } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { AmbientBackground } from './AmbientBackground'
import { BottomNav } from './BottomNav'
import { ActiveWorkoutBar } from './ActiveWorkoutBar'
import { useOnline } from '@/lib/hooks/useOnline'
import { cn } from '@/lib/cn'

export function AppShell() {
  const { pathname } = useLocation()
  const online = useOnline()
  return (
    <div className="mx-auto min-h-dvh max-w-[480px]">
      <AmbientBackground />
      {/* key op pathname zorgt voor een zachte overgang tussen tabs */}
      {/* Offline: ruimte voor het offline-label bovenin */}
      <main key={pathname} className={cn('animate-fade px-md pt-safe pb-[calc(env(safe-area-inset-bottom)+132px)] transition-[padding] duration-200', !online && 'mt-7')}>
        <Suspense fallback={<div className="min-h-dvh" />}>
          <Outlet />
        </Suspense>
      </main>
      <div className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-[480px] pb-[max(env(safe-area-inset-bottom),12px)]">
        <ActiveWorkoutBar />
        <BottomNav />
      </div>
    </div>
  )
}
