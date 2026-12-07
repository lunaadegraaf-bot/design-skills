import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, LineChart, Pencil, Trash2, Trophy } from 'lucide-react'
import { Card, CardHeader, EmptyState, IconButton, Segmented, toast } from '@/components/ui'
import { fmtDec, formatNumber } from '@/lib/format'
import { epley1RM, exerciseSeries, isWorkingSet, recordsFor, roundKg } from '@/lib/calc/training'
import { EQUIPMENT_LABEL, MUSCLE_LABEL } from '../data/exercises'
import { deleteCustomExercise, useExerciseMap, useWorkouts } from '../store'
import { TrendChart } from '../components/Charts'
import { ExerciseForm } from '../components/ExerciseForm'

const dateFmt = new Intl.DateTimeFormat('nl-NL', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

export function ExerciseDetail() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const ex = useExerciseMap().get(id)
  const workouts = useWorkouts()
  const [metric, setMetric] = useState<'1rm' | 'volume' | 'gewicht'>('1rm')
  const [editing, setEditing] = useState(false)

  const list = useMemo(() => (workouts ?? []).filter((w) => w.exerciseIds.includes(id)), [workouts, id])
  const series = useMemo(() => exerciseSeries(id, list), [id, list])
  const rec = useMemo(() => recordsFor(id, list), [id, list])

  if (!ex) return workouts ? <p className="pt-lg text-muted">Oefening niet gevonden.</p> : null

  const chart = series.map((p) => ({ t: p.t, v: metric === '1rm' ? p.oneRM : metric === 'volume' ? p.volume : p.heaviest }))

  return (
    <div className="space-y-sm pb-lg">
      <header className="flex items-center gap-xs pb-xs pt-lg">
        <IconButton label="Terug" onClick={() => nav(-1)}>
          <ChevronLeft />
        </IconButton>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-title">{ex.name}</h1>
          <p className="truncate text-caption text-muted">
            {MUSCLE_LABEL[ex.primary]}
            {ex.secondary.length > 0 && ` · ${ex.secondary.map((m) => MUSCLE_LABEL[m]).join(', ')}`} · {EQUIPMENT_LABEL[ex.equipment]}
          </p>
        </div>
        {ex.custom && (
          <>
            <IconButton label="Bewerken" onClick={() => setEditing(true)}>
              <Pencil />
            </IconButton>
            <IconButton
              label="Verwijderen"
              onClick={async () => {
                if (!confirm(`"${ex.name}" verwijderen?`)) return
                const r = await deleteCustomExercise(ex.id)
                if (!r.ok) return alert(r.reason)
                toast('Oefening verwijderd')
                nav(-1)
              }}
            >
              <Trash2 />
            </IconButton>
          </>
        )}
      </header>

      <Card delay={0}>
        <CardHeader title="Persoonlijke records" icon={<Trophy />} />
        <div className="grid grid-cols-3 gap-xs text-center">
          <Rec label="Zwaarste" value={rec.heaviestKg ? `${fmtDec(rec.heaviestKg)} kg` : '–'} />
          <Rec label="Beste 1RM" value={rec.best1RM ? `${fmtDec(roundKg(rec.best1RM))} kg` : '–'} />
          <Rec label="Meeste volume" value={rec.bestSessionVolume ? `${formatNumber(rec.bestSessionVolume)} kg` : '–'} />
        </div>
      </Card>

      <Card delay={40}>
        <CardHeader title="Verloop" icon={<LineChart />} />
        <Segmented
          className="mb-sm"
          value={metric}
          onChange={setMetric}
          options={[
            { value: '1rm', label: 'Geschatte 1RM' },
            { value: 'gewicht', label: 'Zwaarste' },
            { value: 'volume', label: 'Volume' },
          ]}
        />
        {chart.length >= 2 ? (
          <TrendChart data={chart} unit="kg" tone={metric === 'volume' ? 'lilac' : 'rose'} />
        ) : (
          <p className="py-lg text-center text-caption text-muted">De grafiek verschijnt na minimaal twee trainingen met deze oefening.</p>
        )}
      </Card>

      <h2 className="px-xs pt-xs text-caption font-semibold uppercase tracking-wide text-muted">Geschiedenis</h2>
      {list.length === 0 ? (
        <Card>
          <EmptyState icon={<LineChart />} title="Nog niet gedaan" text="Na je eerste training met deze oefening zie je hier je sets." />
        </Card>
      ) : (
        list.map((w, i) => (
          <Card key={w.id} delay={Math.min(i, 6) * 30}>
            <Link to={`/training/geschiedenis/${w.id}`} className="mb-xs flex justify-between text-caption">
              <span className="font-semibold text-mist">{w.name}</span>
              <span className="text-muted">{dateFmt.format(w.startedAt)}</span>
            </Link>
            {w.exercises
              .filter((e) => e.exerciseId === id)
              .flatMap((e) => e.sets)
              .map((s, si) => (
                <div key={si} className="flex justify-between py-0.5 text-body tabular-nums">
                  <span className="text-muted">{s.type === 'warmup' ? 'W' : si + 1}</span>
                  <span>
                    {fmtDec(s.weightKg)} kg × {s.reps}
                  </span>
                  <span className="w-20 text-right text-caption text-faint">{isWorkingSet(s) ? `1RM ${fmtDec(roundKg(epley1RM(s.weightKg, s.reps)))}` : ''}</span>
                </div>
              ))}
          </Card>
        ))
      )}
      <ExerciseForm open={editing} onClose={() => setEditing(false)} initial={ex} />
    </div>
  )
}

function Rec({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white/[0.03] px-1 py-xs">
      <p className="text-body font-semibold">{value}</p>
      <p className="text-[11px] text-muted">{label}</p>
    </div>
  )
}
