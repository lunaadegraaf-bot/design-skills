import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CalendarDays, Check, ChevronLeft, ChevronRight, Clock, Dumbbell, Flame, Minus, Pencil, Plus, Target, Trash2 } from 'lucide-react'
import { Button, Card, CardHeader, IconButton, Input, NumberInput, ProgressBar, Sheet, toast } from '@/components/ui'
import { updateProfile, updateSettings, useProfile, useSettings } from '@/db/repo'
import type { Workout } from '@/db/types'
import { addWeeks, formatVolume, maxRestDays, pctChange, streakDays, weekGoal, weekKey, weekStart, weekSummary } from '@/lib/calc/progress'
import { workoutVolume } from '@/lib/calc/training'
import { isoWeek, parseNum } from '@/lib/format'
import { cn } from '@/lib/cn'
import { addPastWorkout, deleteWorkout, updateWorkout, usePrograms, useRoutines, useWorkouts } from '@/features/training/store'

const rangeFmt = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short' })
const dayFmt = new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' })
const timeFmt = new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit' })
const MAX_GOAL = 14

/** '51 min' of '1 u 25 min' */
const formatMinutes = (ms: number) => {
  const m = Math.round(ms / 60000)
  return m >= 60 ? `${Math.floor(m / 60)} u${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`
}

/** Alles rond "Workouts deze week" aanpassen: weekdoel, schema en de trainingen zelf */
export function WeekPage() {
  const nav = useNavigate()
  const [sp, setSp] = useSearchParams()
  const profile = useProfile()
  const settings = useSettings()
  const workouts = useWorkouts()
  const programs = usePrograms()
  const routines = useRoutines()
  const [editing, setEditing] = useState<Workout | 'nieuw' | null>(null)

  const current = weekStart(Date.now())
  const offset = Math.min(4, Number(sp.get('week') ?? 0) || 0)
  const ws = addWeeks(current, offset)
  const list = useMemo(() => (workouts ?? []).filter((w) => w.startedAt >= ws && w.startedAt < addWeeks(ws, 1)).sort((a, b) => a.startedAt - b.startedAt), [workouts, ws])
  if (!profile || !workouts) return null

  const def = profile.trainingDaysPerWeek
  const goal = weekGoal(ws, def, settings.weekGoals)
  const hasOverride = settings.weekGoals?.[weekKey(ws)] != null
  const now = weekSummary(workouts, ws)
  const prev = weekSummary(workouts, addWeeks(ws, -1), offset === 0 ? Date.now() - 7 * 86_400_000 : Infinity)
  const diff = pctChange(now.volume, prev.volume)
  const vol = formatVolume(now.volume)
  const program = programs.find((p) => p.id === settings.activeProgramId) ?? (programs.length === 1 ? programs[0] : undefined)
  const planDays = program?.days.length ?? 0
  const streak = streakDays(workouts, def)

  const setWeekGoal = async (n: number) => {
    const v = Math.max(1, Math.min(MAX_GOAL, n))
    const goals = { ...(settings.weekGoals ?? {}) }
    if (v === def) delete goals[weekKey(ws)]
    else goals[weekKey(ws)] = v
    // Oude weken opruimen (ouder dan een jaar)
    const cutoff = weekKey(addWeeks(current, -52))
    for (const k of Object.keys(goals)) if (k < cutoff) delete goals[k]
    await updateSettings({ weekGoals: goals })
  }
  const setDefault = async (n: number) => updateProfile({ trainingDaysPerWeek: Math.max(1, Math.min(7, n)) })
  const label = offset === 0 ? 'Deze week' : offset === 1 ? 'Volgende week' : offset === -1 ? 'Vorige week' : `Week ${isoWeek(new Date(ws))}`

  return (
    <div className="space-y-sm pb-lg">
      <header className="flex items-center gap-xs pb-xs pt-lg">
        <IconButton label="Terug" onClick={() => nav(-1)}>
          <ChevronLeft />
        </IconButton>
        <div className="min-w-0 flex-1">
          <h1 className="text-title">{label}</h1>
          <p className="text-caption text-muted">
            Week {isoWeek(new Date(ws))} · {rangeFmt.format(ws)} – {rangeFmt.format(addWeeks(ws, 1) - 1)}
          </p>
        </div>
        <IconButton label="Vorige week" onClick={() => setSp({ week: String(offset - 1) }, { replace: true })}>
          <ChevronLeft />
        </IconButton>
        <IconButton label="Volgende week" className={cn(offset >= 4 && 'invisible')} onClick={() => setSp({ week: String(offset + 1) }, { replace: true })}>
          <ChevronRight />
        </IconButton>
      </header>

      {/* Samenvatting */}
      <Card delay={0} className="bg-pink-plum">
        <div className="flex items-end justify-between">
          <p className="text-display leading-none tabular-nums">
            {now.count}
            <span className="text-heading font-semibold text-muted"> / {goal}</span>
          </p>
          <span className="mb-1 text-caption text-muted">{now.count >= goal ? 'Weekdoel gehaald' : `nog ${goal - now.count} te gaan`}</span>
        </div>
        <ProgressBar className="mt-sm" value={now.count / goal} label="Trainingen deze week" />
        <p className="mt-sm text-caption text-muted">
          {vol.value} {vol.unit === 't' ? 'ton' : 'kg'} volume · {Math.round(now.minutes)} min
          {diff != null && ` · ${diff > 0 ? '+' : ''}${Math.round(diff)}% volume t.o.v. vorige week`}
        </p>
      </Card>

      {/* Weekdoel */}
      <Card delay={40}>
        <CardHeader title="Weekdoel" icon={<Target />} />
        <GoalRow
          title={offset === 0 ? 'Deze week' : 'Deze week (geselecteerd)'}
          hint={hasOverride ? `Afwijkend van je standaard (${def})` : 'Gelijk aan je standaard'}
          value={goal}
          max={MAX_GOAL}
          onChange={setWeekGoal}
        />
        {hasOverride && (
          <button type="button" className="mt-1 min-h-11 text-caption font-semibold text-blush" onClick={() => void setWeekGoal(def)}>
            Terug naar standaard ({def})
          </button>
        )}
        {program && planDays > 0 && planDays !== goal && (
          <button
            type="button"
            onClick={() => void setWeekGoal(planDays).then(() => toast(`Weekdoel ${planDays} trainingen`))}
            className="mt-xs flex min-h-12 w-full items-center gap-sm rounded-2xl border border-rose/40 bg-rose/10 px-sm text-left text-caption active:bg-rose/20"
          >
            <CalendarDays className="size-5 shrink-0 text-blush" />
            <span className="flex-1">
              Je schema "{program.name}" heeft <b>{planDays} trainingsdagen</b>
            </span>
            <span className="font-semibold text-blush">Gebruik {planDays}</span>
          </button>
        )}
        <div className="my-sm border-t border-line" />
        <GoalRow title="Standaard per week" hint="Geldt voor alle weken zonder afwijkend doel en voor je reeks" value={def} max={7} onChange={setDefault} />
        <p className="mt-xs text-[11px] text-faint">Je caloriedoel verandert pas als je het in Profiel opnieuw laat berekenen.</p>
      </Card>

      {/* Trainingen van deze week */}
      <Card delay={80} padded={false}>
        <div className="px-md pt-md">
          <CardHeader title={`Trainingen (${list.length})`} icon={<Dumbbell />} />
        </div>
        {list.length === 0 ? (
          <p className="px-md pb-sm text-caption text-muted">Nog geen trainingen in deze week.</p>
        ) : (
          <ul className="stagger">
            {list.map((w) => (
              <li key={w.id}>
                <button type="button" onClick={() => setEditing(w)} className="flex min-h-16 w-full items-center gap-sm border-t border-line px-md py-xs text-left active:bg-white/5">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-rose-glow shadow-glow">
                    <Check className="size-3.5 text-mist" strokeWidth={3} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body">{w.name}</span>
                    <span className="block text-caption text-muted first-letter:uppercase">
                      {dayFmt.format(w.startedAt)} · {timeFmt.format(w.startedAt)} · {formatMinutes(w.finishedAt - w.startedAt)}
                      {w.exercises.length > 0 && ` · ${formatVolume(workoutVolume(w)).value} ${formatVolume(workoutVolume(w)).unit}`}
                    </span>
                  </span>
                  <Pencil className="size-4 shrink-0 text-muted" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="border-t border-line p-sm">
          <Button variant="ghost" block onClick={() => setEditing('nieuw')}>
            <Plus /> Training achteraf toevoegen
          </Button>
        </div>
      </Card>

      {/* Actief schema */}
      <Card delay={120} padded={false}>
        <div className="px-md pt-md">
          <CardHeader title="Actief schema" icon={<CalendarDays />} action={<Link to="/training" className="text-caption font-semibold text-blush">Schema's beheren</Link>} />
        </div>
        {programs.length === 0 ? (
          <p className="px-md pb-md text-caption text-muted">Nog geen schema. Maak er een bij Training om een weekplan op Home te zien.</p>
        ) : (
          <ul role="radiogroup" aria-label="Actief schema">
            {[...programs.map((p) => ({ id: p.id, name: p.name, days: p.days.length })), { id: '', name: 'Geen schema', days: -1 }].map((p) => {
              const on = (settings.activeProgramId ?? (programs.length === 1 ? programs[0].id : '')) === p.id
              return (
                <li key={p.id || 'geen'}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => void updateSettings({ activeProgramId: p.id || undefined }).then(() => toast(p.id ? `${p.name} is actief` : 'Geen actief schema'))}
                    className="flex min-h-14 w-full items-center gap-sm border-t border-line px-md text-left active:bg-white/5"
                  >
                    <span className={cn('grid size-5 shrink-0 place-items-center rounded-full border-2', on ? 'border-rose' : 'border-line')}>{on && <span className="size-2.5 rounded-full bg-rose" />}</span>
                    <span className="flex-1">
                      <span className="block text-body">{p.name}</span>
                      {p.days >= 0 && <span className="block text-caption text-muted">{p.days} trainingsdagen per week</span>}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      {/* Reeks */}
      <Card delay={160}>
        <CardHeader title="Reeks" icon={<Flame />} />
        <p className="text-title tabular-nums">
          {streak} <span className="text-body font-normal text-muted">{streak === 1 ? 'dag' : 'dagen'}</span>
        </p>
        <p className="text-caption text-muted">
          Je reeks loopt door zolang je niet meer dan {maxRestDays(def)} {maxRestDays(def) === 1 ? 'rustdag' : 'rustdagen'} achter elkaar hebt. Dat volgt uit je standaard van {def} per week.
        </p>
      </Card>

      <WorkoutSheet value={editing} routines={routines} defaultDay={offset === 0 ? Date.now() : ws + 12 * 3_600_000} onClose={() => setEditing(null)} />
    </div>
  )
}

function GoalRow({ title, hint, value, max, onChange }: { title: string; hint: string; value: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center gap-sm">
      <div className="min-w-0 flex-1">
        <p className="text-body">{title}</p>
        <p className="text-caption text-muted">{hint}</p>
      </div>
      <div className="flex items-center gap-xs">
        <IconButton label={`${title} verlagen`} disabled={value <= 1} onClick={() => onChange(value - 1)} className="glass !size-11 rounded-full disabled:opacity-30">
          <Minus />
        </IconButton>
        <span className="w-8 text-center text-title tabular-nums" aria-live="polite">
          {value}
        </span>
        <IconButton label={`${title} verhogen`} disabled={value >= max} onClick={() => onChange(value + 1)} className="glass !size-11 rounded-full disabled:opacity-30">
          <Plus />
        </IconButton>
      </div>
    </div>
  )
}

/* ---------- Training aanpassen of achteraf toevoegen ---------- */

const pad = (n: number) => String(n).padStart(2, '0')
const toLocalInput = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function WorkoutSheet({
  value,
  routines,
  defaultDay,
  onClose,
}: {
  value: Workout | 'nieuw' | null
  routines: { id: string; name: string }[]
  defaultDay: number
  onClose: () => void
}) {
  const isNew = value === 'nieuw'
  return (
    <Sheet open={!!value} onClose={onClose} title={isNew ? 'Training achteraf toevoegen' : 'Training aanpassen'}>
      {value && <WorkoutForm key={isNew ? 'nieuw' : value.id} workout={isNew ? undefined : value} routines={routines} defaultDay={defaultDay} onClose={onClose} />}
    </Sheet>
  )
}

function WorkoutForm({ workout, routines, defaultDay, onClose }: { workout?: Workout; routines: { id: string; name: string }[]; defaultDay: number; onClose: () => void }) {
  const nav = useNavigate()
  const [name, setName] = useState(workout?.name ?? '')
  const [routineId, setRoutineId] = useState(workout?.routineId ?? '')
  const [start, setStart] = useState(() => {
    if (workout) return toLocalInput(workout.startedAt)
    const d = new Date(defaultDay)
    d.setMinutes(0, 0, 0)
    d.setHours(Math.max(7, d.getHours() - 1))
    return toLocalInput(d.getTime())
  })
  const [minutes, setMinutes] = useState(workout ? String(Math.round((workout.finishedAt - workout.startedAt) / 60000)) : '60')
  const [notes, setNotes] = useState(workout?.notes ?? '')
  const startT = new Date(start).getTime()
  const min = parseNum(minutes)
  const ok = !!name.trim() && Number.isFinite(startT) && startT <= Date.now() && min != null && min >= 1 && min <= 600

  return (
    <form
      className="space-y-sm"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!ok) return
        if (workout) {
          await updateWorkout(workout.id, { name: name.trim(), startedAt: startT, finishedAt: startT + min! * 60_000, notes: notes.trim() || undefined, routineId: routineId || undefined })
          toast('Training aangepast')
        } else {
          await addPastWorkout({ name: name.trim(), startedAt: startT, minutes: min!, routineId: routineId || undefined, notes: notes.trim() || undefined })
          toast('Training toegevoegd')
        }
        onClose()
      }}
    >
      {routines.length > 0 && (
        <label className="block">
          <span className="mb-xs block text-caption text-muted">Training uit je schema (optioneel)</span>
          <select
            value={routineId}
            onChange={(e) => {
              setRoutineId(e.target.value)
              const r = routines.find((x) => x.id === e.target.value)
              if (r && (!name.trim() || routines.some((x) => x.name === name))) setName(r.name)
            }}
            className="glass h-12 w-full rounded-2xl px-sm text-body text-mist outline-none"
          >
            <option value="">Geen</option>
            {routines.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <Input label="Naam" placeholder="Bijv. Push of Hardlopen" value={name} onChange={(e) => setName(e.target.value)} />
      <div className="grid grid-cols-[1fr_110px] gap-sm">
        <label className="block min-w-0">
          <span className="mb-xs block text-caption text-muted">Begonnen op</span>
          <input type="datetime-local" max={toLocalInput(Date.now())} value={start} onChange={(e) => setStart(e.target.value)} className="glass h-12 w-full min-w-0 rounded-2xl px-sm text-body text-mist outline-none [color-scheme:dark]" />
        </label>
        <NumberInput label="Duur" suffix="min" decimal={false} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
      </div>
      <Input label="Notitie (optioneel)" value={notes} onChange={(e) => setNotes(e.target.value)} />
      {!workout && <p className="text-[11px] text-faint">Een training die je achteraf toevoegt, telt mee voor je weekdoel en reeks, maar heeft geen sets en dus geen volume of records.</p>}
      <Button type="submit" block disabled={!ok}>
        Opslaan
      </Button>
      {workout && (
        <div className="grid grid-cols-2 gap-sm">
          {workout.exercises.length > 0 ? (
            <Button variant="secondary" onClick={() => nav(`/training/geschiedenis/${workout.id}`)}>
              <Clock /> Sets bekijken
            </Button>
          ) : (
            <span />
          )}
          <Button
            variant="ghost"
            className="!border-danger/40 !text-danger"
            onClick={async () => {
              if (!confirm(`"${workout.name}" verwijderen?`)) return
              await deleteWorkout(workout.id)
              toast('Training verwijderd')
              onClose()
            }}
          >
            <Trash2 /> Verwijderen
          </Button>
        </div>
      )}
    </form>
  )
}
