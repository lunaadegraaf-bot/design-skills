import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronRight, Dumbbell, Plus, Salad, Scale, Trash2, Trophy, TrendingDown, TrendingUp } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button, Card, CardHeader, EmptyState, NumberInput, Segmented, Sheet, toast } from '@/components/ui'
import { useProfile } from '@/db/repo'
import type { BodyWeight } from '@/db/types'
import { addWeeks, allRecords, etaToTarget, formatVolume, weekBuckets, weekStart, weightTrend } from '@/lib/calc/progress'
import { roundKg } from '@/lib/calc/training'
import { dayKey, fmtDec, parseNum } from '@/lib/format'
import { useExerciseMap, useWorkouts } from '@/features/training/store'
import { deleteBodyWeight, saveBodyWeight, useBodyWeights, useFoodLogsSince } from './store'
import { WeekBars, WeightChart, type WeightPoint } from './components/Charts'

type Range = '12' | '26' | '52'
const RANGE_LABEL: Record<Range, string> = { '12': '12 weken', '26': '6 maanden', '52': '1 jaar' }
const nf = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 1 })
const dateFmt = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' })
const shortDate = new Intl.DateTimeFormat('nl-NL', { weekday: 'short', day: 'numeric', month: 'short' })

export function ProgressPage() {
  const [range, setRange] = useState<Range>('12')
  const weeks = Number(range)
  return (
    <div className="space-y-sm pb-lg">
      <PageHeader title="Voortgang" />
      <Segmented value={range} onChange={setRange} options={(['12', '26', '52'] as Range[]).map((r) => ({ value: r, label: RANGE_LABEL[r] }))} />
      <WeightCard weeks={weeks} />
      <TrainingCard weeks={weeks} />
      <NutritionCard weeks={weeks} />
      <RecordsCard />
    </div>
  )
}

/* ---------- Gewicht ---------- */

function WeightCard({ weeks }: { weeks: number }) {
  const profile = useProfile()
  const all = useBodyWeights()
  const [editing, setEditing] = useState<Partial<BodyWeight> | null>(null)

  const from = dayKey(new Date(addWeeks(weekStart(Date.now()), -(weeks - 1))))
  const list = useMemo(() => (all ?? []).filter((w) => w.day >= from), [all, from])
  if (!profile || !all) return null

  const target = profile.nutritionGoal !== 'onderhouden' ? profile.targetWeightKg : undefined
  const latest = all[all.length - 1]
  // Trend over de laatste 4 weken met metingen (of minder), zodat oude data het tempo niet vertekent
  const recentFrom = latest ? dayKey(new Date(new Date(`${latest.day}T12:00:00`).getTime() - 28 * 86_400_000)) : ''
  const trend = weightTrend(all.filter((w) => w.day >= recentFrom))
  const rangeTrend = weightTrend(list)
  const data: WeightPoint[] = list.map((w) => {
    const t = new Date(`${w.day}T12:00:00`).getTime()
    return { t, v: w.weightKg, trend: rangeTrend ? Math.round(rangeTrend.at(t) * 10) / 10 : undefined }
  })
  const change = list.length > 1 ? list[list.length - 1].weightKg - list[0].weightKg : 0
  const eta = latest && target && trend ? etaToTarget(latest.weightKg, target, trend.perWeek) : undefined
  const toGo = latest && target ? target - latest.weightKg : undefined

  return (
    <Card delay={0}>
      <CardHeader
        title="Lichaamsgewicht"
        icon={<Scale />}
        action={
          <Button size="sm" onClick={() => setEditing({ day: dayKey(), weightKg: latest?.weightKg })}>
            <Plus /> Loggen
          </Button>
        }
      />
      {!latest ? (
        <EmptyState icon={<Scale />} title="Nog geen metingen" text="Log je gewicht een paar keer per week, het liefst op hetzelfde moment. Dan zie je hier je trend." />
      ) : (
        <>
          <div className="flex items-end justify-between gap-sm">
            <p className="text-heading tabular-nums">
              {nf.format(latest.weightKg)} <span className="text-body font-normal text-muted">kg</span>
            </p>
            {list.length > 1 && (
              <p className="flex items-center gap-1 pb-1 text-caption text-muted">
                {change <= 0 ? <TrendingDown className="size-4 text-blush" /> : <TrendingUp className="size-4 text-blush" />}
                {change > 0 ? '+' : ''}
                {nf.format(Math.round(change * 10) / 10)} kg in deze periode
              </p>
            )}
          </div>
          {target != null && toGo != null && (
            <p className="mt-1 text-caption text-muted">
              Doel {nf.format(target)} kg ·{' '}
              {Math.abs(toGo) < 0.05
                ? 'bereikt!'
                : `nog ${nf.format(Math.abs(Math.round(toGo * 10) / 10))} kg${eta ? `, bij dit tempo rond ${dateFmt.format(eta)}` : ''}`}
            </p>
          )}
          {trend && <p className="text-caption text-faint">Tempo laatste 4 weken: {trend.perWeek > 0 ? '+' : ''}{nf.format(Math.round(trend.perWeek * 100) / 100)} kg per week</p>}
          {data.length > 1 ? (
            <div className="mt-sm">
              <WeightChart data={data} target={target} />
              <div className="mt-xs flex gap-md text-caption text-muted">
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-rose" /> Gewicht
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-0.5 w-4 border-t-2 border-dashed border-lilac" /> Trend
                </span>
                {target != null && (
                  <span className="flex items-center gap-1.5">
                    <span className="h-0.5 w-4 border-t-2 border-dashed border-blush/70" /> Doel
                  </span>
                )}
              </div>
            </div>
          ) : (
            <p className="mt-sm rounded-2xl border border-line p-sm text-caption text-muted">Na je tweede meting in deze periode verschijnt hier de grafiek met trendlijn.</p>
          )}
          <ul className="mt-sm divide-y divide-line">
            {[...all].reverse().slice(0, 4).map((w) => (
              <li key={w.id}>
                <button type="button" onClick={() => setEditing(w)} className="flex min-h-11 w-full items-center justify-between text-body active:opacity-70">
                  <span className="text-muted first-letter:uppercase">{shortDate.format(new Date(`${w.day}T12:00:00`))}</span>
                  <span className="tabular-nums">{nf.format(w.weightKg)} kg</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <WeightSheet value={editing} onClose={() => setEditing(null)} />
    </Card>
  )
}

function WeightSheet({ value, onClose }: { value: Partial<BodyWeight> | null; onClose: () => void }) {
  return (
    <Sheet open={!!value} onClose={onClose} title={value?.id ? 'Meting aanpassen' : 'Gewicht loggen'}>
      {value && <WeightForm key={value.id ?? 'nieuw'} value={value} onClose={onClose} />}
    </Sheet>
  )
}

function WeightForm({ value, onClose }: { value: Partial<BodyWeight>; onClose: () => void }) {
  const [day, setDay] = useState(value.day ?? dayKey())
  const [kg, setKg] = useState(fmtDec(value.weightKg))
  const n = parseNum(kg)
  const ok = n != null && n >= 25 && n <= 350 && !!day && day <= dayKey()
  return (
    <form
      className="space-y-sm"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!ok) return
        if (value.id && value.day !== day) await deleteBodyWeight(value.id)
        await saveBodyWeight(day, Math.round(n! * 10) / 10)
        toast('Gewicht opgeslagen')
        onClose()
      }}
    >
      <NumberInput label="Gewicht" suffix="kg" value={kg} onChange={(e) => setKg(e.target.value)} autoFocus />
      <label className="block">
        <span className="mb-xs block text-caption text-muted">Datum</span>
        <input type="date" max={dayKey()} value={day} onChange={(e) => setDay(e.target.value)} className="glass h-12 w-full rounded-2xl px-md text-body text-mist outline-none [color-scheme:dark]" />
      </label>
      <p className="text-caption text-faint">Eén meting per dag. Je profielgewicht volgt je laatste meting; je doelen veranderen pas als je ze in Profiel opnieuw berekent.</p>
      <Button type="submit" block disabled={!ok}>
        Opslaan
      </Button>
      {value.id && (
        <Button
          type="button"
          variant="ghost"
          block
          className="!border-danger/40 !text-danger"
          onClick={async () => {
            await deleteBodyWeight(value.id!)
            toast('Meting verwijderd')
            onClose()
          }}
        >
          <Trash2 /> Verwijderen
        </Button>
      )}
    </form>
  )
}

/* ---------- Training ---------- */

function TrainingCard({ weeks }: { weeks: number }) {
  const nav = useNavigate()
  const profile = useProfile()
  const workouts = useWorkouts()
  const [mode, setMode] = useState<'volume' | 'aantal'>('volume')
  const buckets = useMemo(() => weekBuckets(workouts ?? [], [], weeks), [workouts, weeks])
  if (!workouts || !profile) return null
  const avgCount = buckets.reduce((s, b) => s + b.workouts, 0) / buckets.length
  const totalVol = buckets.reduce((s, b) => s + b.volume, 0)
  const vol = formatVolume(totalVol)
  return (
    <Card delay={40}>
      <CardHeader title="Training per week" icon={<Dumbbell />} />
      {workouts.length === 0 ? (
        <EmptyState icon={<Dumbbell />} title="Nog geen trainingen" text="Rond je eerste training af om je volume en aantal trainingen per week te zien." action={<Button size="sm" onClick={() => nav('/training')}>Naar training</Button>} />
      ) : (
        <>
          <Segmented
            className="mb-sm"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'volume', label: 'Volume' },
              { value: 'aantal', label: 'Trainingen' },
            ]}
          />
          <p className="text-caption text-muted">
            {mode === 'volume' ? (
              <>
                Totaal <span className="text-mist">{vol.value} {vol.unit === 't' ? 'ton' : 'kg'}</span> in deze periode
              </>
            ) : (
              <>
                Gemiddeld <span className="text-mist">{nf.format(Math.round(avgCount * 10) / 10)}</span> per week · doel {profile.trainingDaysPerWeek}
              </>
            )}
          </p>
          <div className="mt-xs">
            {mode === 'volume' ? (
              <WeekBars data={buckets.map((b) => ({ ws: b.ws, v: b.volume }))} unit="kg" format={(v) => (v >= 1000 ? `${nf.format(Math.round(v / 100) / 10)}t` : nf.format(Math.round(v)))} />
            ) : (
              <WeekBars data={buckets.map((b) => ({ ws: b.ws, v: b.workouts }))} unit="trainingen" target={profile.trainingDaysPerWeek} tone="lilac" />
            )}
          </div>
        </>
      )}
    </Card>
  )
}

/* ---------- Voeding ---------- */

function NutritionCard({ weeks }: { weeks: number }) {
  const nav = useNavigate()
  const profile = useProfile()
  const from = dayKey(new Date(addWeeks(weekStart(Date.now()), -(weeks - 1))))
  const logs = useFoodLogsSince(from)
  const [mode, setMode] = useState<'kcal' | 'eiwit'>('kcal')
  const buckets = useMemo(() => weekBuckets([], logs ?? [], weeks), [logs, weeks])
  if (!profile || !logs) return null
  const withData = buckets.filter((b) => b.kcal != null)
  const avg = (k: 'kcal' | 'protein') => (withData.length ? withData.reduce((s, b) => s + (b[k] ?? 0), 0) / withData.length : 0)
  return (
    <Card delay={80}>
      <CardHeader title="Gemiddelde inname per dag" icon={<Salad />} />
      {logs.length === 0 ? (
        <EmptyState icon={<Salad />} title="Nog geen voeding gelogd" text="Zodra je eten logt, zie je hier per week je gemiddelde calorieën en eiwit." action={<Button size="sm" onClick={() => nav('/voeding/toevoegen')}>Voeding toevoegen</Button>} />
      ) : (
        <>
          <Segmented
            className="mb-sm"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'kcal', label: 'Calorieën' },
              { value: 'eiwit', label: 'Eiwit' },
            ]}
          />
          <p className="text-caption text-muted">
            {mode === 'kcal' ? (
              <>
                Gemiddeld <span className="text-mist">{nf.format(Math.round(avg('kcal')))} kcal</span> · doel {nf.format(profile.targets.kcal)}
              </>
            ) : (
              <>
                Gemiddeld <span className="text-mist">{nf.format(Math.round(avg('protein')))} g</span> · doel {profile.targets.proteinG} g
              </>
            )}
          </p>
          <div className="mt-xs">
            {mode === 'kcal' ? (
              <WeekBars data={buckets.map((b) => ({ ws: b.ws, v: b.kcal == null ? null : Math.round(b.kcal) }))} unit="kcal" target={profile.targets.kcal} format={(v) => nf.format(Math.round(v))} />
            ) : (
              <WeekBars data={buckets.map((b) => ({ ws: b.ws, v: b.protein == null ? null : Math.round(b.protein) }))} unit="g eiwit" target={profile.targets.proteinG} tone="lilac" format={(v) => nf.format(Math.round(v))} />
            )}
          </div>
          <p className="mt-xs text-caption text-faint">Gemiddelde over de dagen waarop je iets hebt gelogd.</p>
        </>
      )}
    </Card>
  )
}

/* ---------- Records ---------- */

function RecordsCard() {
  const workouts = useWorkouts()
  const exMap = useExerciseMap()
  const [all, setAll] = useState(false)
  const rows = useMemo(() => allRecords(workouts ?? []).sort((a, b) => b.lastAt - a.lastAt), [workouts])
  if (!workouts) return null
  const shown = all ? rows : rows.slice(0, 8)
  return (
    <Card delay={120} padded={false}>
      <div className="px-md pt-md">
        <CardHeader title={`Persoonlijke records${rows.length ? ` (${rows.length})` : ''}`} icon={<Trophy />} />
      </div>
      {rows.length === 0 ? (
        <div className="px-md pb-md">
          <EmptyState icon={<Trophy />} title="Nog geen records" text="Je records per oefening verschijnen hier na je eerste training met gewicht en herhalingen." />
        </div>
      ) : (
        <>
          <ul className="stagger border-t border-line">
            {shown.map((r) => (
              <li key={r.exerciseId}>
                <Link to={`/training/oefeningen/${r.exerciseId}`} className="flex min-h-14 items-center gap-sm border-b border-line px-md py-xs last:border-b-0 active:bg-white/5">
                  <span className="min-w-0 flex-1">
                    <span className="block text-body">{exMap.get(r.exerciseId)?.name ?? 'Verwijderde oefening'}</span>
                    <span className="block text-caption text-muted tabular-nums">
                      Zwaarst {nf.format(r.heaviestKg)} kg · meeste volume {nf.format(Math.round(r.bestSessionVolume))} kg · {r.sessions}×
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block text-title text-blush tabular-nums">{nf.format(roundKg(r.best1RM))}</span>
                    <span className="block text-[11px] text-muted">1RM kg</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
          {rows.length > 8 && (
            <button type="button" onClick={() => setAll(!all)} className="min-h-12 w-full border-t border-line text-caption font-semibold text-blush">
              {all ? 'Minder tonen' : `Alle ${rows.length} tonen`}
            </button>
          )}
          <p className="px-md pb-sm pt-xs text-[11px] text-faint">Gewichten in kg. 1RM is een schatting volgens Epley.</p>
        </>
      )}
    </Card>
  )
}
