import { useMemo } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight, Clock, Dumbbell, History, Medal, Trash2, Trophy } from 'lucide-react'
import { Button, Card, CardHeader, EmptyState, IconButton, Logo, toast } from '@/components/ui'
import { db } from '@/db/db'
import type { Workout } from '@/db/types'
import { fmtDec, formatDuration, formatNumber } from '@/lib/format'
import { detectPRs, roundKg, workingSetCount, workoutVolume, type PR } from '@/lib/calc/training'
import { deleteWorkout, useExerciseMap, useWorkouts } from '../store'

const dayFmt = new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' })
const monthFmt = new Intl.DateTimeFormat('nl-NL', { month: 'long', year: 'numeric' })

export function HistoryPage() {
  const nav = useNavigate()
  const workouts = useWorkouts()
  const groups = useMemo(() => {
    const m = new Map<string, Workout[]>()
    for (const w of workouts ?? []) {
      const k = monthFmt.format(w.startedAt)
      m.set(k, [...(m.get(k) ?? []), w])
    }
    return [...m]
  }, [workouts])
  if (!workouts) return null
  return (
    <div className="space-y-sm pb-lg">
      <header className="flex items-center gap-xs pb-xs pt-lg">
        <IconButton label="Terug" onClick={() => nav(-1)}>
          <ChevronLeft />
        </IconButton>
        <h1 className="text-title">Geschiedenis</h1>
      </header>
      {workouts.length === 0 && (
        <Card>
          <EmptyState
            icon={<History />}
            title="Nog geen trainingen"
            text="Afgeronde trainingen verschijnen hier, per maand, met je volume en records."
            action={
              <Link to="/training">
                <Button size="sm">Start een training</Button>
              </Link>
            }
          />
        </Card>
      )}
      {groups.map(([month, list]) => (
        <section key={month} className="space-y-sm">
          <h2 className="px-xs pt-xs text-caption font-semibold uppercase tracking-wide text-muted">{month}</h2>
          {list.map((w, i) => (
            <WorkoutRow key={w.id} w={w} delay={Math.min(i, 6) * 30} />
          ))}
        </section>
      ))}
    </div>
  )
}

function WorkoutRow({ w, delay }: { w: Workout; delay: number }) {
  const exMap = useExerciseMap()
  return (
    <Link to={`/training/geschiedenis/${w.id}`} className="block">
      <Card delay={delay} className="active:scale-[0.99]">
        <div className="flex items-start gap-sm">
          <div className="min-w-0 flex-1">
            <p className="text-body font-semibold">{w.name}</p>
            <p className="text-caption capitalize text-muted">{dayFmt.format(w.startedAt)}</p>
            <p className="mt-xs flex gap-sm text-caption text-muted">
              <span className="flex items-center gap-1">
                <Clock className="size-3.5 text-blush" /> {formatDuration(w.finishedAt - w.startedAt)}
              </span>
              <span className="flex items-center gap-1">
                <Dumbbell className="size-3.5 text-blush" /> {formatNumber(workoutVolume(w))} kg
              </span>
            </p>
            <p className="mt-xs truncate text-caption text-faint">{w.exercises.map((e) => exMap.get(e.exerciseId)?.name).filter(Boolean).join(', ')}</p>
          </div>
          <ChevronRight className="size-5 text-muted" />
        </div>
      </Card>
    </Link>
  )
}

export function WorkoutDetail({ summary = false }: { summary?: boolean }) {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const w = useLiveQuery(async () => (await db.workouts.get(id)) ?? null, [id])
  const history = useWorkouts()
  const exMap = useExerciseMap()
  const prs = useMemo(() => (w && history ? detectPRs(w, history) : []), [w, history])
  if (w === undefined) return null
  if (w === null) return <p className="pt-lg text-muted">Training niet gevonden.</p>

  const prByEx = new Map<string, PR[]>()
  for (const p of prs) prByEx.set(p.exerciseId, [...(prByEx.get(p.exerciseId) ?? []), p])

  return (
    <div className="space-y-sm pb-lg">
      {summary ? (
        <div className="flex flex-col items-center pb-xs pt-lg text-center">
          <Logo variant="rose" className="mb-sm h-8 w-auto" />
          <h1 className="text-heading">Goed gedaan!</h1>
          <p className="text-body text-muted">{w.name} is opgeslagen.</p>
        </div>
      ) : (
        <header className="flex items-center gap-xs pb-xs pt-lg">
          <IconButton label="Terug" onClick={() => nav(-1)}>
            <ChevronLeft />
          </IconButton>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-title">{w.name}</h1>
            <p className="text-caption capitalize text-muted">{dayFmt.format(w.startedAt)}</p>
          </div>
          <IconButton
            label="Training verwijderen"
            onClick={async () => {
              if (!confirm('Deze training verwijderen?')) return
              await deleteWorkout(w.id)
              toast('Training verwijderd')
              nav(-1)
            }}
          >
            <Trash2 />
          </IconButton>
        </header>
      )}

      <div className="grid grid-cols-2 gap-sm">
        <Stat label="Duur" value={formatDuration(w.finishedAt - w.startedAt)} delay={0} />
        <Stat label="Volume" value={`${formatNumber(workoutVolume(w))} kg`} delay={30} />
        <Stat label="Sets" value={String(workingSetCount(w))} delay={60} />
        <Stat label="Records" value={String(prs.length)} delay={90} highlight={prs.length > 0} />
      </div>

      {prs.length > 0 && (
        <Card delay={120} className="border-rose/50">
          <CardHeader title="Nieuwe persoonlijke records" icon={<Trophy />} />
          <ul className="stagger space-y-1">
            {prs.map((p, i) => (
              <li key={i} className="flex items-center gap-xs text-body">
                <Medal className="size-4 text-rose" />
                <span className="flex-1 truncate">{exMap.get(p.exerciseId)?.name}</span>
                <span className="text-caption text-blush">{prLabel(p)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {w.notes && (
        <Card delay={140}>
          <p className="text-caption text-muted">Notitie</p>
          <p className="text-body">{w.notes}</p>
        </Card>
      )}

      {w.exercises.map((e, i) => (
        <Card key={i} delay={160 + Math.min(i, 6) * 30}>
          <Link to={`/training/oefeningen/${e.exerciseId}`} className="mb-xs flex items-center justify-between gap-xs">
            <span className="truncate text-body font-semibold text-blush">{exMap.get(e.exerciseId)?.name ?? 'Onbekende oefening'}</span>
            {prByEx.has(e.exerciseId) && <Trophy className="size-4 shrink-0 text-rose" />}
          </Link>
          {e.notes && <p className="mb-xs text-caption text-muted">{e.notes}</p>}
          {e.sets.map((s, si) => (
            <div key={si} className="flex justify-between py-0.5 text-body tabular-nums">
              <span className="w-8 text-muted">{s.type === 'warmup' ? 'W' : s.type === 'drop' ? 'D' : s.type === 'falen' ? 'F' : si + 1}</span>
              <span className="flex-1">
                {fmtDec(s.weightKg)} kg × {s.reps}
              </span>
            </div>
          ))}
        </Card>
      ))}

      {summary && (
        <Button block size="lg" onClick={() => nav('/', { replace: true })}>
          Naar Home
        </Button>
      )}
    </div>
  )
}

function prLabel(p: PR) {
  if (p.kind === 'gewicht') return `Zwaarste: ${fmtDec(p.value)} kg`
  if (p.kind === '1rm') return `1RM: ${fmtDec(roundKg(p.value))} kg`
  return `Volume: ${formatNumber(p.value)} kg`
}

function Stat({ label, value, delay, highlight }: { label: string; value: string; delay: number; highlight?: boolean }) {
  return (
    <Card delay={delay} className={highlight ? 'border-rose/50' : undefined}>
      <p className="text-caption text-muted">{label}</p>
      <p className={highlight ? 'text-title text-rose' : 'text-title'}>{value}</p>
    </Card>
  )
}
