import { Outlet, useLocation } from 'react-router-dom'
import { AmbientBackground } from './AmbientBackground'
import { BottomNav } from './BottomNav'
import { ActiveWorkoutBar } from './ActiveWorkoutBar'

export function AppShell() {
  const { pathname } = useLocation()
  return (
    <div className="mx-auto min-h-dvh max-w-[480px]">
      <AmbientBackground />
      {/* key op pathname zorgt voor een zachte overgang tussen tabs */}
      <main key={pathname} className="animate-fade px-md pt-safe pb-[calc(env(safe-area-inset-bottom)+132px)]">
        <Outlet />
      </main>
      <div className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-[480px] pb-[max(env(safe-area-inset-bottom),12px)]">
        <ActiveWorkoutBar />
        <BottomNav />
      </div>
    </div>
  )
}
