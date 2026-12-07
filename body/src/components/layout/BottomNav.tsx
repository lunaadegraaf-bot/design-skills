import { NavLink } from 'react-router-dom'
import { Dumbbell, House, Salad, TrendingUp, UserRound } from 'lucide-react'
import { cn } from '@/lib/cn'

const items = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/training', label: 'Training', icon: Dumbbell },
  { to: '/voeding', label: 'Voeding', icon: Salad },
  { to: '/voortgang', label: 'Voortgang', icon: TrendingUp },
  { to: '/profiel', label: 'Profiel', icon: UserRound },
]

export function BottomNav() {
  return (
    <nav aria-label="Hoofdnavigatie" className="glass mx-sm flex items-stretch justify-between rounded-[28px] px-1 py-1">
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            cn(
              'relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-[22px] text-[11px] font-medium transition-colors duration-200 active:scale-95',
              isActive ? 'text-rose' : 'text-muted',
            )
          }
        >
          {({ isActive }) => (
            <>
              {isActive && (
                <span
                  aria-hidden
                  className="absolute inset-1 -z-10 animate-fade rounded-[18px] bg-soft-glass opacity-40"
                />
              )}
              <Icon className="size-[22px]" strokeWidth={isActive ? 2.1 : 1.7} style={isActive ? { filter: 'drop-shadow(0 0 6px rgb(240 85 168 / 0.6))' } : undefined} />
              <span>{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
