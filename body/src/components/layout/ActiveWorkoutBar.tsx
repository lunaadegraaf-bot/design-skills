import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Timer } from 'lucide-react'
import { db } from '@/db/db'
import { formatDuration } from '@/lib/format'

/** Balk "Training bezig" boven de navigatie zolang er een training loopt. */
export function ActiveWorkoutBar() {
  const active = useLiveQuery(() => db.activeWorkout.get('current'))
  const { pathname } = useLocation()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [active])
  if (!active || pathname.startsWith('/training/actief')) return null
  return (
    <Link
      to="/training/actief"
      className="glass mx-sm mb-xs flex min-h-12 animate-rise items-center gap-sm rounded-pill px-md text-caption"
    >
      <span className="relative flex size-2">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-rose opacity-60" />
        <span className="relative inline-flex size-2 rounded-full bg-rose" />
      </span>
      <span className="font-semibold">Training bezig</span>
      <span className="text-muted">{active.name}</span>
      <span className="ml-auto flex items-center gap-1 tabular-nums text-blush">
        <Timer className="size-4" />
        {formatDuration(now - active.startedAt)}
      </span>
      <ChevronRight className="size-4 text-muted" />
    </Link>
  )
}
