import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CalendarCheck, Check, ChevronRight, Circle, CircleDot, Dumbbell, Flame, Play, Plus, Salad, ShieldCheck, Sun, Trophy, TrendingUp, X } from 'lucide-react'
import { Button, Card, CardHeader, EmptyState, Logo, ProgressBar, ProgressRing } from '@/components/ui'
import { useProfile, useSettings } from '@/db/repo'
import type { Workout } from '@/db/types'
import { dayKey, fmtDec, formatNumber, isoWeek } from '@/lib/format'
import { dayTotals, r1 } from '@/lib/calc/food'
import { amountOf } from '@/lib/calc/nutrients'
import { useNutrientTiles } from '@/features/nutrition/components/NutrientTiles'
import { roundKg } from '@/lib/calc/training'
import { addWeeks, formatVolume, minutesOnDay, weekGoal, mostTrainedExercise, pctChange, streakDays, strengthSeries, weekPlan, weekStart, weekSummary, type PlanStatus } from '@/lib/calc/progress'
import { cn } from '@/lib/cn'
import { useActiveWorkout, useExerciseMap, usePrograms, useRoutines, useWorkouts } from '@/features/training/store'
import { useStartWorkout } from '@/features/training/useStartWorkout'
import { TrendChart } from '@/features/training/components/Charts'
import { useDayLogs } from '@/features/nutrition/store'

const WEEKDAY_SHORT = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo']
/** Doel voor de ring "Training" op een dag */
const TRAINING_MINUTES_GOAL = 60

/** Herinnering als de laatste backup meer dan 14 dagen oud is (en er al iets te verliezen valt) */
function needsBackup(lastBackupAt: number | undefined, onboardedAt: number, workoutCount: number) {
  const DAY = 86_400_000
  const since = lastBackupAt ?? onboardedAt
  return Date.now() - since > 14 * DAY && (workoutCount > 0 || !!lastBackupAt)
}

function greeting(h: number) {
  if (h < 6) return 'Goedenacht'
  if (h < 12) return 'Goedemorgen'
  if (h < 18) return 'Goedemiddag'
  return 'Goedenavond'
}

export function HomePage() {
  const profile = useProfile()
  const settings = useSettings()
  const programs = usePrograms()
  const routines = useRoutines()
  const workouts = useWorkouts()
  const active = useActiveWorkout()
  const today = dayKey()
  const logs = useDayLogs(today)
  const start = useStartWorkout()
  const nav = useNavigate()

  const program = programs.find((p) => p.id === settings.activeProgramId) ?? (programs.length === 1 ? programs[0] : undefined)
  const plan = useMemo(() => weekPlan(program, workouts ?? []), [program, workouts])
  if (!profile || !workouts || !logs) return null

  const routineName = (id: string) => routines.find((r) => r.id === id)?.name ?? 'Training'
  const todayPlan = plan.find((p) => p.status === 'vandaag')
  const todayRoutine = todayPlan ? routines.find((r) => r.id === todayPlan.routineId) : undefined

  return (
    <div className="space-y-sm pb-lg">
      <header className="pb-xs pt-lg">
        <Logo className="mb-sm h-6 w-auto" />
        <h1 className="text-heading">
          {greeting(new Date().getHours())}, {profile.name}
        </h1>
        <p className="text-caption text-muted">
          Week {isoWeek(new Date())} · {program ? program.name : 'geen actief schema'}
        </p>
      </header>

      <WeekCard workouts={workouts} defaultGoal={profile.trainingDaysPerWeek} goal={weekGoal(weekStart(Date.now()), profile.trainingDaysPerWeek, settings.weekGoals)} />
      <StrengthCard workouts={workouts} chosen={settings.dashboardExerciseId} />
      <TodayCard
        kcal={dayTotals(logs).total.kcal}
        kcalGoal={profile.targets.kcal}
        protein={dayTotals(logs).total.protein}
        proteinGoal={profile.targets.proteinG}
        minutes={minutesOnDay(workouts, today) + (active && dayKey(new Date(active.startedAt)) === today ? (Date.now() - active.startedAt) / 60000 : 0)}
      />
      <NutritionCard logs={logs} targets={profile.targets} />

      <Card delay={160} padded={false}>
        <div className="px-md pt-md">
          <CardHeader
            title="Plan van deze week"
            icon={<CalendarCheck />}
            action={plan.length > 0 && <span className="text-caption text-muted">{plan.filter((p) => p.status === 'gedaan').length} / {plan.length} gedaan</span>}
          />
        </div>
        {!program ? (
          <div className="px-md pb-md">
            <EmptyState
              icon={<CalendarCheck />}
              title={programs.length ? 'Kies een actief schema' : 'Nog geen weekschema'}
              text={programs.length ? 'Open een schema bij Training en zet het op actief. Dan zie je hier je week.' : 'Koppel je trainingen aan weekdagen, dan zie je hier wat er deze week op de planning staat.'}
              action={
                <Button size="sm" variant="secondary" onClick={() => nav(programs.length ? '/training' : routines.length ? '/training/schema/nieuw' : '/training/routine/nieuw')}>
                  {programs.length ? 'Naar Training' : routines.length ? 'Schema maken' : 'Eerst een training maken'}
                </Button>
              }
            />
          </div>
        ) : plan.length === 0 ? (
          <p className="px-md pb-md text-caption text-muted">Je schema "{program.name}" heeft nog geen dagen.</p>
        ) : (
          <ul className="stagger">
            {plan.map((p, i) => (
              <li key={i}>
                <Link
                  to={p.workoutId ? `/training/geschiedenis/${p.workoutId}` : `/training/routine/${p.routineId}`}
                  className={cn('flex min-h-14 items-center gap-sm border-t border-line px-md py-xs active:bg-white/5', p.status === 'vandaag' && 'bg-rose/[0.07]')}
                >
                  <StatusIcon status={p.status} />
                  <span className="w-7 text-caption font-semibold uppercase text-muted">{WEEKDAY_SHORT[p.weekday - 1]}</span>
                  <span className={cn('min-w-0 flex-1 truncate text-body', p.status === 'gedaan' && 'text-muted')}>{routineName(p.routineId)}</span>
                  <StatusLabel status={p.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {needsBackup(settings.lastBackupAt, profile.onboardedAt, workouts.length) && (
        <Link to="/profiel" className="glass flex min-h-14 animate-rise items-center gap-sm rounded-card px-md py-sm active:bg-white/5">
          <ShieldCheck className="size-5 shrink-0 text-blush" />
          <span className="min-w-0 flex-1">
            <span className="block text-body">Tijd voor een backup</span>
            <span className="block text-caption text-muted">Je data staat alleen op deze telefoon. Exporteer hem in Profiel.</span>
          </span>
          <ChevronRight className="size-4 text-muted" />
        </Link>
      )}

      <div className="grid grid-cols-2 gap-sm">
        {active ? (
          <Button size="lg" block onClick={() => nav('/training/actief')}>
            <Play /> Verder
          </Button>
        ) : todayRoutine ? (
          <Button size="lg" block onClick={() => void start(todayRoutine)}>
            <Play /> <span className="truncate">{todayRoutine.name}</span>
          </Button>
        ) : (
          <Button size="lg" block onClick={() => nav('/training')}>
            <Plus /> Start training
          </Button>
        )}
        <Button size="lg" variant="secondary" block onClick={() => nav('/voeding/toevoegen')}>
          <Salad /> Voeding
        </Button>
      </div>
    </div>
  )
}

/* ---------- Workouts deze week ---------- */

function WeekCard({ workouts, goal, defaultGoal }: { workouts: Workout[]; goal: number; defaultGoal: number }) {
  const ws = weekStart(Date.now())
  const now = weekSummary(workouts, ws)
  // Eerlijk vergelijken: vorige week tot hetzelfde moment
  const prev = weekSummary(workouts, addWeeks(ws, -1), Date.now() - 7 * 86_400_000)
  const streak = streakDays(workouts, defaultGoal)
  const vol = formatVolume(now.volume)
  const diff = pctChange(now.volume, prev.volume)
  return (
    <Link to="/week" className="block rounded-card transition-transform active:scale-[0.99]" aria-label="Workouts deze week bekijken en aanpassen">
    <Card delay={0} className="bg-pink-plum">
      <CardHeader title="Workouts deze week" icon={<Flame />} action={<span className="flex items-center gap-0.5 text-caption font-semibold text-blush">Aanpassen <ChevronRight className="size-4" /></span>} />
      <div className="flex items-end justify-between gap-sm">
        <p className="text-display leading-none tabular-nums">
          {now.count}
          <span className="text-heading font-semibold text-muted"> / {goal}</span>
        </p>
        {now.count >= goal ? (
          <span className="mb-1 rounded-pill bg-rose/20 px-sm py-1 text-caption font-semibold text-blush">Weekdoel gehaald</span>
        ) : (
          <span className="mb-1 text-caption text-muted">nog {goal - now.count} te gaan</span>
        )}
      </div>
      <ProgressBar className="mt-sm" value={now.count / goal} label="Workouts deze week" />
      <dl className="mt-md grid grid-cols-3 gap-xs">
        <Stat label="Reeks" value={`${streak}`} unit={streak === 1 ? 'dag' : 'dagen'} />
        <Stat label="Volume" value={vol.value} unit={vol.unit === 't' ? 'ton' : 'kg'} />
        <Stat
          label="Vs. vorige week"
          value={diff == null ? (now.volume > 0 ? 'nieuw' : '–') : `${diff > 0 ? '+' : ''}${Math.round(diff)}%`}
          tone={diff == null ? undefined : diff >= 0 ? 'up' : 'down'}
        />
      </dl>
    </Card>
    </Link>
  )
}

function Stat({ label, value, unit, tone }: { label: string; value: string; unit?: string; tone?: 'up' | 'down' }) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-[11px] text-muted">{label}</dt>
      <dd className={cn('text-title tabular-nums', tone === 'up' && 'text-blush', tone === 'down' && 'text-muted')}>
        {value}
        {unit && <span className="ml-1 text-caption font-normal text-muted">{unit}</span>}
      </dd>
    </div>
  )
}

/* ---------- Krachtprogressie ---------- */

function StrengthCard({ workouts, chosen }: { workouts: Workout[]; chosen?: string }) {
  const nav = useNavigate()
  const exMap = useExerciseMap()
  const id = chosen ?? mostTrainedExercise(workouts)
  const s = useMemo(() => (id ? strengthSeries(id, workouts) : undefined), [id, workouts])
  const name = id ? exMap.get(id)?.name : undefined

  return (
    <Card delay={40}>
      <CardHeader
        title={name ? `${name} · 12 weken` : 'Krachtprogressie'}
        icon={<TrendingUp />}
        action={s?.pr && (
          <span className="flex animate-pop items-center gap-1 rounded-pill bg-rose-glow px-xs py-0.5 text-[11px] font-semibold text-mist shadow-glow">
            <Trophy className="size-3" /> Nieuw PR
          </span>
        )}
      />
      {!id || !s ? (
        <EmptyState icon={<Dumbbell />} title="Nog geen krachtdata" text="Na je eerste training met gewicht zie je hier je geschatte 1RM groeien." action={<Button size="sm" onClick={() => nav('/training')}>Start een training</Button>} />
      ) : s.points.length === 0 ? (
        <p className="text-caption text-muted">De laatste 12 weken heb je {name ?? 'deze oefening'} niet getraind. Je beste geschatte 1RM is {formatNumber(roundKg(s.best))} kg.</p>
      ) : (
        <Link to={`/training/oefeningen/${id}`} className="block">
          <div className="flex items-end justify-between">
            <p className="text-heading tabular-nums">
              {String(roundKg(s.latest)).replace('.', ',')} <span className="text-body font-normal text-muted">kg</span>
            </p>
            <p className="pb-1 text-caption text-muted">
              {s.points.length > 1 && `${s.change >= 0 ? '+' : ''}${String(roundKg(s.change)).replace('.', ',')} kg · `}geschatte 1RM
            </p>
          </div>
          {s.points.length > 1 ? (
            <TrendChart data={s.points} unit="kg" height={140} />
          ) : (
            <p className="mt-xs text-caption text-faint">Na nog een training met deze oefening verschijnt hier de lijn.</p>
          )}
        </Link>
      )}
      {id && !chosen && <p className="mt-xs text-[11px] text-faint">Je meest getrainde oefening. Kies een andere in Profiel.</p>}
    </Card>
  )
}

/* ---------- Vandaag ---------- */

function TodayCard({ kcal, kcalGoal, protein, proteinGoal, minutes }: { kcal: number; kcalGoal: number; protein: number; proteinGoal: number; minutes: number }) {
  const rows = [
    { label: 'Calorieën', now: kcal, goal: kcalGoal, unit: 'kcal', dot: 'bg-rose' },
    { label: 'Eiwit', now: protein, goal: proteinGoal, unit: 'g', dot: 'bg-blush' },
    { label: 'Training', now: minutes, goal: TRAINING_MINUTES_GOAL, unit: 'min', dot: 'bg-lilac' },
  ]
  const pct = (r: (typeof rows)[number]) => (r.goal > 0 ? Math.round((r.now / r.goal) * 100) : 0)
  return (
    <Card delay={80}>
      <CardHeader title="Vandaag" icon={<Sun />} />
      <div className="flex items-center gap-md">
        <ProgressRing value={kcal / kcalGoal} size={124} stroke={10} tone="rose" label="Calorieën vandaag">
          <ProgressRing value={protein / proteinGoal} size={98} stroke={10} tone="blush" label="Eiwit vandaag">
            <ProgressRing value={minutes / TRAINING_MINUTES_GOAL} size={72} stroke={10} tone="lilac" label="Trainingsminuten vandaag" />
          </ProgressRing>
        </ProgressRing>
        <ul className="min-w-0 flex-1 space-y-sm">
          {rows.map((r) => (
            <li key={r.label} className="flex items-center gap-xs">
              <span className={cn('size-2.5 shrink-0 rounded-full', r.dot)} />
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] text-muted">{r.label}</span>
                <span className="block truncate text-body font-semibold tabular-nums">
                  {formatNumber(r.now)}
                  <span className="font-normal text-muted"> / {formatNumber(r.goal)} {r.unit}</span>
                </span>
              </span>
              <span className="text-caption font-semibold tabular-nums">{pct(r)}%</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  )
}

/* ---------- Voeding vandaag ---------- */

function NutritionCard({ logs, targets }: { logs: Parameters<typeof dayTotals>[0]; targets: { kcal: number; proteinG: number; carbsG: number; fatG: number } }) {
  const { total } = dayTotals(logs)
  // Dezelfde kopjes als in het dagoverzicht van Voeding
  const macros = useNutrientTiles().map((m) => ({ label: m.label, now: amountOf(total, m.key), goal: m.goal, tone: m.tone, max: m.kind === 'max' }))
  return (
    <Card delay={120}>
      <Link to="/voeding" className="block">
        <CardHeader
          title="Voeding vandaag"
          icon={<Salad />}
          action={
            <span className="flex items-center text-caption text-muted">
              {logs.length ? `${logs.length} ${logs.length === 1 ? 'item' : 'items'}` : 'nog niets gelogd'}
              <ChevronRight className="size-4" />
            </span>
          }
        />
        <p className="text-heading tabular-nums">
          {formatNumber(total.kcal)} <span className="text-body font-normal text-muted">/ {formatNumber(targets.kcal)} kcal</span>
        </p>
        <p className="mb-sm text-caption text-muted">
          {total.kcal <= targets.kcal ? `Nog ${formatNumber(targets.kcal - total.kcal)} kcal over` : `${formatNumber(total.kcal - targets.kcal)} kcal boven je doel`}
        </p>
        <div className="space-y-xs">
          {macros.map((m) => (
            <div key={m.label}>
              <div className="mb-1 flex justify-between text-caption">
                <span className="text-muted">{m.label}</span>
                <span className="tabular-nums">
                  {fmtDec(r1(m.now))} <span className="text-muted">/ {m.max ? 'max ' : ''}{fmtDec(r1(m.goal))} g</span>
                </span>
              </div>
              <ProgressBar value={m.goal ? m.now / m.goal : 0} tone={m.tone} height={6} label={m.label} />
            </div>
          ))}
        </div>
      </Link>
    </Card>
  )
}

/* ---------- Weekplan ---------- */

function StatusIcon({ status }: { status: PlanStatus }) {
  if (status === 'gedaan')
    return (
      <span className="grid size-6 place-items-center rounded-full bg-rose-glow shadow-glow">
        <Check className="size-3.5 text-mist" strokeWidth={3} />
      </span>
    )
  if (status === 'vandaag') return <CircleDot className="size-6 text-rose" />
  if (status === 'gemist') return <X className="size-6 p-1 text-faint" />
  return <Circle className="size-6 text-faint" />
}

function StatusLabel({ status }: { status: PlanStatus }) {
  const map: Record<PlanStatus, [string, string]> = {
    gedaan: ['Gedaan', 'text-blush'],
    vandaag: ['Vandaag', 'rounded-pill bg-rose/20 px-xs py-0.5 text-blush'],
    gepland: ['Gepland', 'text-muted'],
    gemist: ['Overgeslagen', 'text-faint'],
  }
  const [label, cls] = map[status]
  return <span className={cn('text-caption font-medium', cls)}>{label}</span>
}
