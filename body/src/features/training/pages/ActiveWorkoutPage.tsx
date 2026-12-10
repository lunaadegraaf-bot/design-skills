import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronDown, GripVertical, MoreHorizontal, Pencil, NotebookPen, Plus, Repeat, Timer, Trash2, X } from 'lucide-react'
import { ActionSheet, Button, Card, IconButton, Input, Sheet, toast } from '@/components/ui'
import { db } from '@/db/db'
import type { ActiveWorkout, SetType, WorkoutSet } from '@/db/types'
import { useSettings } from '@/db/repo'
import { cn } from '@/lib/cn'
import { fmtDec, formatDuration, formatNumber, parseNum } from '@/lib/format'
import { previousSets, routineChanges, workoutVolume } from '@/lib/calc/training'
import { ExercisePicker } from '../components/ExercisePicker'
import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { addExercisesToActive, applyWorkoutToRoutine, discardWorkout, finishWorkout, replaceExerciseInActive, useExerciseMap, useWorkouts } from '../store'
import { restDoneSignal, unlockAudio } from '../rest'
import { SortableRow, fmtRest } from './RoutineEditor'

const SET_TYPE: Record<SetType, { short: string; label: string; cls: string }> = {
  warmup: { short: 'W', label: 'Warming-up', cls: 'text-lilac' },
  normaal: { short: '', label: 'Normaal', cls: 'text-mist' },
  drop: { short: 'D', label: 'Drop set', cls: 'text-blush' },
  falen: { short: 'F', label: 'Tot falen', cls: 'text-danger' },
}

/** Setnummers: warming-ups krijgen "W", de rest telt door */
function setLabels(sets: WorkoutSet[]) {
  let n = 0
  return sets.map((s) => (s.type === 'warmup' ? 'W' : String(++n)))
}

export function ActiveWorkoutPage() {
  const nav = useNavigate()
  const settings = useSettings()
  const exMap = useExerciseMap()
  const history = useWorkouts()
  const [w, setW] = useState<ActiveWorkout | null | undefined>(undefined)
  const pending = useRef<ActiveWorkout | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  // Eenmalig laden; daarna is de lokale staat leidend en wordt hij doorlopend opgeslagen
  useEffect(() => {
    void db.activeWorkout.get('current').then((a) => setW(a ?? null))
  }, [])

  const flush = useCallback(() => {
    clearTimeout(timer.current)
    if (pending.current) {
      const snapshot = pending.current
      pending.current = null
      return db.activeWorkout.put(snapshot)
    }
  }, [])

  useEffect(() => {
    const onHide = () => void flush()
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', onHide)
      void flush()
    }
  }, [flush])

  const commit = useCallback(
    (mut: (d: ActiveWorkout) => void, immediate = false) => {
      setW((cur) => {
        if (!cur) return cur
        const next = structuredClone(cur)
        mut(next)
        pending.current = next
        clearTimeout(timer.current)
        timer.current = setTimeout(() => void flush(), immediate ? 0 : 300)
        return next
      })
    },
    [flush],
  )

  // Klok
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  // Rusttimer afgelopen → signaal (één keer per rustperiode)
  const signalled = useRef<number | undefined>(undefined)
  useEffect(() => {
    if (w?.restEndsAt && now >= w.restEndsAt && signalled.current !== w.restEndsAt) {
      signalled.current = w.restEndsAt
      restDoneSignal()
      commit((d) => {
        d.restEndsAt = undefined
      })
    }
  }, [now, w?.restEndsAt, commit])

  const prevById = useMemo(() => {
    const m = new Map<string, WorkoutSet[]>()
    if (!w || !history) return m
    for (const e of w.exercises) if (!m.has(e.exerciseId)) m.set(e.exerciseId, previousSets(e.exerciseId, history, w.startedAt))
    return m
  }, [w, history])

  const [picker, setPicker] = useState<null | { mode: 'add' } | { mode: 'replace'; index: number }>(null)
  const [exMenu, setExMenu] = useState<number | null>(null)
  const [setMenu, setSetMenu] = useState<{ ei: number; si: number } | null>(null)
  const [noteFor, setNoteFor] = useState<number | 'workout' | null>(null)
  const [restFor, setRestFor] = useState<number | null>(null)
  const [workoutMenu, setWorkoutMenu] = useState(false)
  const [confirmFinish, setConfirmFinish] = useState(false)
  const [reorder, setReorder] = useState(false)
  const [routineAsk, setRoutineAsk] = useState<{ name: string; order: boolean; sets: { exerciseId: string; from: number; to: number }[] } | null>(null)
  const [editing, setEditing] = useState<number | null>(null)

  if (w === undefined) return null
  if (w === null) {
    return (
      <div className="pt-lg">
        <Card>
          <p className="text-title">Geen actieve training</p>
          <p className="mb-sm text-caption text-muted">Start een training vanuit het trainingsoverzicht.</p>
          <Button block onClick={() => nav('/training', { replace: true })}>
            Naar Training
          </Button>
        </Card>
      </div>
    )
  }

  const doneSets = w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0)
  const openSets = w.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0)

  function toggleSet(ei: number, si: number) {
    unlockAudio()
    const e = w!.exercises[ei]
    const s = e.sets[si]
    if (s.done) {
      commit((d) => {
        d.exercises[ei].sets[si].done = false
      }, true)
      return
    }
    // Lege velden overnemen van de vorige keer (zoals placeholder getoond)
    const prev = prevById.get(e.exerciseId)?.[si]
    const weightKg = s.weightKg ?? prev?.weightKg ?? null
    const reps = s.reps ?? prev?.reps ?? null
    if (reps == null) {
      toast('Vul eerst het aantal herhalingen in')
      return
    }
    commit((d) => {
      const t = d.exercises[ei].sets[si]
      t.weightKg = weightKg ?? 0
      t.reps = reps
      t.done = true
      if (e.restSec > 0) d.restEndsAt = Date.now() + e.restSec * 1000
    }, true)
    navigator.vibrate?.(12)
  }

  async function finish(routineDecided = false) {
    if (!routineDecided && w!.routineId) {
      const r = await db.routines.get(w!.routineId)
      const c = r && routineChanges(r.exercises, workoutShape(w!))
      if (r && c && (c.order || c.sets.length)) {
        setConfirmFinish(false)
        setRoutineAsk({ name: r.name, ...c })
        return
      }
    }
    await flush()
    const saved = await finishWorkout()
    if (!saved) {
      toast('Geen afgeronde sets: training niet bewaard')
      nav('/training', { replace: true })
      return
    }
    nav(`/training/klaar/${saved.id}`, { replace: true })
  }

  const restLeft = w.restEndsAt ? Math.max(0, w.restEndsAt - now) : 0
  const resting = restLeft > 0
  const restText = formatDuration(restLeft).replace(/^0(\d:)/, '$1')
  const volume = workoutVolume({ exercises: w.exercises.map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) })) })

  return (
    <div className="space-y-sm pb-24">
      <header className="sticky top-0 z-20 -mx-md flex items-center gap-xs bg-midnight/80 px-md pb-xs pt-[max(env(safe-area-inset-top),12px)] backdrop-blur-xl">
        <IconButton label="Minimaliseren" onClick={() => nav('/training')}>
          <ChevronDown />
        </IconButton>
        <div className="min-w-0 flex-1">
          <input
            aria-label="Naam van de training"
            className="w-full truncate bg-transparent text-title outline-none"
            value={w.name}
            onChange={(e) => commit((d) => void (d.name = e.target.value))}
          />
          <p className="flex items-center gap-xs text-caption tabular-nums text-muted">
            <Timer className="size-3.5 text-blush" /> {formatDuration(now - w.startedAt)} · {formatNumber(volume)} kg · {doneSets} sets
          </p>
        </div>
        <IconButton label="Meer opties" onClick={() => setWorkoutMenu(true)}>
          <MoreHorizontal />
        </IconButton>
        <Button size="sm" onClick={() => (openSets > 0 ? setConfirmFinish(true) : void finish())}>
          Afronden
        </Button>
      </header>

      {w.exercises.length === 0 && (
        <Card>
          <p className="text-body text-muted">Voeg je eerste oefening toe om te beginnen.</p>
        </Card>
      )}

      {w.exercises.map((e, ei) => {
        const ex = exMap.get(e.exerciseId)
        const prev = prevById.get(e.exerciseId) ?? []
        const labels = setLabels(e.sets)
        return (
          <Card key={`${e.exerciseId}-${ei}`} className="!px-sm">
            <div className="flex items-center gap-xs pl-xs">
              <Link to={`/training/oefeningen/${e.exerciseId}`} className="min-w-0 flex-1 truncate text-body font-semibold text-blush">
                {ex?.name ?? 'Onbekende oefening'}
              </Link>
              <IconButton label="Opties voor oefening" onClick={() => setExMenu(ei)}>
                <MoreHorizontal />
              </IconButton>
            </div>
            {e.notes && <p className="mb-xs pl-xs text-caption text-muted">{e.notes}</p>}
            <button type="button" onClick={() => setRestFor(ei)} className="mb-xs flex min-h-8 items-center gap-1 pl-xs text-caption text-muted">
              <Timer className="size-3.5" /> Rust: {fmtRest(e.restSec)}
            </button>

            <div className="grid grid-cols-[36px_1fr_64px_56px_44px] items-center gap-x-xs gap-y-1 text-center">
              <span className="text-[11px] text-faint">SET</span>
              <span className="text-[11px] text-faint">VORIGE</span>
              <span className="text-[11px] text-faint">KG</span>
              <span className="text-[11px] text-faint">REPS</span>
              <span className="grid place-items-center text-faint">
                <Check className="size-3.5" />
              </span>
              {e.sets.map((s, si) => {
                const p = prev[si]
                const st = SET_TYPE[s.type]
                const row = cn('h-11 rounded-xl transition-colors', s.done && 'bg-rose/15')
                return (
                  <div key={si} className="contents">
                    <button type="button" aria-label={`Set ${labels[si]}, type ${st.label}`} onClick={() => setSetMenu({ ei, si })} className={cn(row, 'text-body font-semibold', st.cls)}>
                      {st.short || labels[si]}
                    </button>
                    <button
                      type="button"
                      className={cn(row, 'truncate px-1 text-caption text-muted')}
                      disabled={!p}
                      aria-label={p ? `Vorige keer ${fmtDec(p.weightKg)} kilo maal ${p.reps}, overnemen` : 'Geen vorige waarde'}
                      onClick={() =>
                        p &&
                        commit((d) => {
                          d.exercises[ei].sets[si].weightKg = p.weightKg
                          d.exercises[ei].sets[si].reps = p.reps
                        })
                      }
                    >
                      {p ? `${fmtDec(p.weightKg)} × ${p.reps}` : '–'}
                    </button>
                    <CellInput
                      value={s.weightKg}
                      placeholder={p?.weightKg != null ? fmtDec(p.weightKg) : 'kg'}
                      decimal
                      done={s.done}
                      label={`Gewicht set ${labels[si]}`}
                      onChange={(v) => commit((d) => void (d.exercises[ei].sets[si].weightKg = v))}
                    />
                    <CellInput
                      value={s.reps}
                      placeholder={p?.reps != null ? String(p.reps) : 'reps'}
                      done={s.done}
                      label={`Herhalingen set ${labels[si]}`}
                      onChange={(v) => commit((d) => void (d.exercises[ei].sets[si].reps = v == null ? null : Math.round(v)))}
                    />
                    {editing === ei ? (
                      <button
                        type="button"
                        aria-label={`Set ${labels[si]} verwijderen`}
                        onClick={() => commit((d) => void d.exercises[ei].sets.splice(si, 1), true)}
                        className="mx-auto grid size-11 place-items-center rounded-xl border border-danger/50 text-danger transition-all duration-150 active:scale-90"
                      >
                        <Trash2 className="size-5" />
                      </button>
                    ) : (
                    <button
                      type="button"
                      aria-label={s.done ? 'Set ongedaan maken' : 'Set afronden'}
                      aria-pressed={s.done}
                      onClick={() => toggleSet(ei, si)}
                      className={cn(
                        'mx-auto grid size-11 place-items-center rounded-xl border transition-all duration-150 active:scale-90',
                        s.done ? 'animate-pop border-rose bg-rose-glow text-mist shadow-glow-strong' : 'border-line text-muted',
                      )}
                    >
                      <Check className="size-5" strokeWidth={2.5} />
                    </button>
                    )}
                  </div>
                )
              })}
            </div>
            <div className="mt-sm grid grid-cols-[1fr_auto] gap-xs">
            <Button
              variant="ghost"
              size="sm"
              block
              onClick={() =>
                commit((d) => {
                  const last = d.exercises[ei].sets.at(-1)
                  d.exercises[ei].sets.push({ type: last?.type === 'warmup' ? 'normaal' : (last?.type ?? 'normaal'), weightKg: null, reps: null, done: false })
                })
              }
            >
              <Plus /> Set toevoegen
            </Button>
            {e.sets.length > 0 && (
              <Button variant={editing === ei ? 'primary' : 'ghost'} size="sm" aria-pressed={editing === ei} onClick={() => setEditing(editing === ei ? null : ei)}>
                {editing === ei ? (
                  <>
                    <Check /> Klaar
                  </>
                ) : (
                  <>
                    <Pencil /> Bewerken
                  </>
                )}
              </Button>
            )}
            </div>
          </Card>
        )
      })}

      <Button variant="secondary" block size="lg" onClick={() => setPicker({ mode: 'add' })}>
        <Plus /> Oefening toevoegen
      </Button>
      {w.notes && <p className="px-xs text-caption text-muted">Notitie: {w.notes}</p>}

      {/* Rusttimer: altijd in beeld tijdens de training */}
      <div className="fixed inset-x-0 bottom-[calc(max(env(safe-area-inset-bottom),12px)+76px)] z-30 mx-auto max-w-[480px] px-sm">
        <div
          role="timer"
          aria-label={resting ? `Rust: nog ${restText}` : 'Rust: 0:00'}
          className={`glass flex animate-rise items-center gap-xs rounded-pill py-1 pl-md pr-1 transition-colors ${resting ? 'bg-plum/90 shadow-glow-strong' : 'bg-plum/70'}`}
        >
          <Timer className={`size-5 ${resting ? 'text-rose' : 'text-muted'}`} />
          <span className={`text-title tabular-nums ${resting ? '' : 'text-muted'}`}>{restText}</span>
          <span className="flex-1 text-caption text-muted">{resting ? 'rust' : 'klaar voor je set'}</span>
          {resting && <RestBtn label="15 seconden minder" onClick={() => commit((d) => void (d.restEndsAt = Math.max(Date.now(), (d.restEndsAt ?? 0) - 15000)), true)}>−15</RestBtn>}
          <RestBtn label="15 seconden extra" onClick={() => commit((d) => void (d.restEndsAt = Math.max(d.restEndsAt ?? 0, Date.now()) + 15000), true)}>+15</RestBtn>
          {resting && (
            <RestBtn label="Rust overslaan" onClick={() => commit((d) => void (d.restEndsAt = undefined), true)}>
              <X className="size-5" />
            </RestBtn>
          )}
        </div>
      </div>

      <ExercisePicker
        open={!!picker}
        single={picker?.mode === 'replace'}
        title={picker?.mode === 'replace' ? 'Oefening vervangen' : undefined}
        onClose={() => setPicker(null)}
        onDone={async (ids) => {
          const p = picker
          await flush()
          if (p?.mode === 'replace') await replaceExerciseInActive(p.index, ids[0], settings.defaultRestSec)
          else await addExercisesToActive(ids, settings.defaultRestSec)
          const fresh = await db.activeWorkout.get('current')
          if (fresh) setW(fresh)
        }}
      />

      <ActionSheet
        open={exMenu != null}
        onClose={() => setExMenu(null)}
        title={exMenu != null ? exMap.get(w.exercises[exMenu]?.exerciseId)?.name : undefined}
        actions={
          exMenu == null
            ? []
            : [
                ...(w.exercises.length > 1 ? [{ label: 'Volgorde wijzigen', icon: <ArrowUpDown />, onSelect: () => setReorder(true) }] : []),
                { label: 'Notitie', icon: <NotebookPen />, onSelect: () => setNoteFor(exMenu) },
                { label: 'Rusttijd', icon: <Timer />, onSelect: () => setRestFor(exMenu) },
                { label: 'Vervangen', icon: <Repeat />, onSelect: () => setPicker({ mode: 'replace', index: exMenu }) },
                { label: 'Verwijderen', icon: <Trash2 />, danger: true, onSelect: () => commit((d) => void d.exercises.splice(exMenu, 1), true) },
              ]
        }
      />

      <ActionSheet
        open={!!setMenu}
        onClose={() => setSetMenu(null)}
        title="Settype"
        actions={
          setMenu
            ? [
                ...(Object.keys(SET_TYPE) as SetType[]).map((t) => ({
                  label: SET_TYPE[t].label + (w.exercises[setMenu.ei]?.sets[setMenu.si]?.type === t ? ' ✓' : ''),
                  onSelect: () => commit((d) => void (d.exercises[setMenu.ei].sets[setMenu.si].type = t)),
                })),
                { label: 'Set verwijderen', icon: <Trash2 />, danger: true, onSelect: () => commit((d) => void d.exercises[setMenu.ei].sets.splice(setMenu.si, 1)) },
              ]
            : []
        }
      />

      <ActionSheet
        open={workoutMenu}
        onClose={() => setWorkoutMenu(false)}
        actions={[
          ...(w.exercises.length > 1 ? [{ label: 'Volgorde oefeningen wijzigen', icon: <ArrowUpDown />, onSelect: () => setReorder(true) }] : []),
          { label: 'Notitie bij training', icon: <NotebookPen />, onSelect: () => setNoteFor('workout') },
          {
            label: 'Training annuleren',
            icon: <Trash2 />,
            danger: true,
            onSelect: async () => {
              if (!confirm('Training annuleren? Niets van deze sessie wordt bewaard.')) return
              pending.current = null
              await discardWorkout()
              nav('/training', { replace: true })
            },
          },
        ]}
      />

      <NoteSheet
        open={noteFor != null}
        onClose={() => setNoteFor(null)}
        initial={noteFor === 'workout' ? (w.notes ?? '') : noteFor != null ? (w.exercises[noteFor]?.notes ?? '') : ''}
        onSave={(text) =>
          commit((d) => {
            if (noteFor === 'workout') d.notes = text || undefined
            else if (noteFor != null) d.exercises[noteFor].notes = text || undefined
          }, true)
        }
      />

      <Sheet open={restFor != null} onClose={() => setRestFor(null)} title="Rusttijd">
        <div className="grid grid-cols-4 gap-xs">
          {[0, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300].map((s) => (
            <Button
              key={s}
              variant={restFor != null && w.exercises[restFor]?.restSec === s ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => {
                if (restFor != null) commit((d) => void (d.exercises[restFor].restSec = s), true)
                setRestFor(null)
              }}
            >
              {fmtRest(s)}
            </Button>
          ))}
        </div>
      </Sheet>

      <ReorderSheet
        open={reorder}
        names={w.exercises.map((e) => exMap.get(e.exerciseId)?.name ?? 'Onbekende oefening')}
        onClose={() => setReorder(false)}
        onDone={(order) => {
          setReorder(false)
          setEditing(null)
          if (order.some((v, i) => v !== i)) commit((d) => void (d.exercises = order.map((i) => d.exercises[i])), true)
        }}
      />

      <Sheet open={routineAsk != null} onClose={() => setRoutineAsk(null)} title="Schema aanpassen?">
        <p className="mb-xs text-body text-muted">
          Je training ging anders dan je schema <span className="text-mist">{routineAsk?.name}</span>. Wil je dit ook voor de volgende keer zo doen?
        </p>
        <ul className="mb-sm space-y-1 text-body">
          {routineAsk?.order && (
            <li className="flex items-center gap-xs">
              <ArrowUpDown className="size-4 shrink-0 text-blush" /> Andere volgorde van de oefeningen
            </li>
          )}
          {routineAsk?.sets.map((c, i) => (
            <li key={i} className="flex items-center gap-xs">
              <Pencil className="size-4 shrink-0 text-blush" />
              <span className="min-w-0 flex-1 truncate">{exMap.get(c.exerciseId)?.name ?? 'Oefening'}</span>
              <span className="shrink-0 tabular-nums text-muted">
                {c.from} → <b className="text-mist">{c.to}</b> sets
              </span>
            </li>
          ))}
        </ul>
        <div className="grid gap-sm">
          <Button
            onClick={async () => {
              await applyWorkoutToRoutine(w.routineId!, workoutShape(w))
              setRoutineAsk(null)
              toast('Schema aangepast')
              void finish(true)
            }}
          >
            Pas schema aan
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setRoutineAsk(null)
              void finish(true)
            }}
          >
            Pas schema niet aan
          </Button>
        </div>
      </Sheet>

      <Sheet open={confirmFinish} onClose={() => setConfirmFinish(false)} title="Training afronden?">
        <p className="mb-sm text-body text-muted">
          Je hebt nog {openSets} set{openSets === 1 ? '' : 's'} die niet zijn afgevinkt. Die worden niet bewaard.
        </p>
        <div className="grid grid-cols-2 gap-sm">
          <Button variant="secondary" onClick={() => setConfirmFinish(false)}>
            Doorgaan
          </Button>
          <Button onClick={() => void finish()}>Afronden</Button>
        </div>
      </Sheet>
    </div>
  )
}

/** Oefeningen en aantal sets van de training, om met het schema te vergelijken */
const workoutShape = (w: ActiveWorkout) => w.exercises.map((e) => ({ exerciseId: e.exerciseId, setCount: e.sets.length }))

/** Oefeningen verslepen of met pijltjes verplaatsen; geeft de nieuwe volgorde (indexen) terug */
function ReorderSheet({ open, names, onClose, onDone }: { open: boolean; names: string[]; onClose: () => void; onDone: (order: number[]) => void }) {
  const [order, setOrder] = useState<number[]>([])
  useEffect(() => {
    if (open) setOrder(names.map((_, i) => i))
    // alleen bij openen opnieuw beginnen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e
    if (!over || active.id === over.id) return
    setOrder((o) => arrayMove(o, o.indexOf(Number(active.id)), o.indexOf(Number(over.id))))
  }
  const move = (pos: number, dir: -1 | 1) => setOrder((o) => arrayMove(o, pos, pos + dir))
  return (
    <Sheet open={open} onClose={onClose} title="Volgorde wijzigen">
      <p className="mb-sm text-caption text-muted">Sleep een oefening aan het handvat, of gebruik de pijltjes.</p>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={order.map(String)} strategy={verticalListSortingStrategy}>
          <div className="mb-sm space-y-xs">
            {order.map((idx, pos) => (
              <SortableRow key={idx} id={String(idx)}>
                {(handle) => (
                  <div className="glass flex items-center gap-1 rounded-xl py-1 pl-1 pr-1">
                    <button type="button" aria-label={`${names[idx]} verslepen`} className="grid size-11 shrink-0 touch-none place-items-center text-muted" {...handle}>
                      <GripVertical className="size-5" />
                    </button>
                    <span className="w-5 text-caption tabular-nums text-faint">{pos + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-body">{names[idx]}</span>
                    <IconButton label={`${names[idx]} omhoog`} className="!text-blush disabled:opacity-25" disabled={pos === 0} onClick={() => move(pos, -1)}>
                      <ArrowUp />
                    </IconButton>
                    <IconButton label={`${names[idx]} omlaag`} className="!text-blush disabled:opacity-25" disabled={pos === order.length - 1} onClick={() => move(pos, 1)}>
                      <ArrowDown />
                    </IconButton>
                  </div>
                )}
              </SortableRow>
            ))}
          </div>
        </SortableContext>
      </DndContext>
      <Button block onClick={() => onDone(order)}>
        Klaar
      </Button>
    </Sheet>
  )
}

function RestBtn({ children, onClick, label }: { children: React.ReactNode; onClick: () => void; label?: string }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="grid h-11 min-w-11 place-items-center rounded-pill px-sm text-caption font-semibold text-blush active:bg-white/10">
      {children}
    </button>
  )
}

/** Invoercel die tijdens het typen tekst bewaart (zodat "72," niet verdwijnt) */
function CellInput({ value, placeholder, decimal, done, label, onChange }: { value: number | null; placeholder: string; decimal?: boolean; done: boolean; label: string; onChange: (v: number | null) => void }) {
  const [text, setText] = useState(value == null ? '' : fmtDec(value))
  const focused = useRef(false)
  useEffect(() => {
    if (!focused.current) setText(value == null ? '' : fmtDec(value))
  }, [value])
  return (
    <input
      aria-label={label}
      inputMode={decimal ? 'decimal' : 'numeric'}
      enterKeyHint="next"
      className={cn(
        'h-11 w-full rounded-xl border border-transparent bg-white/[0.04] text-center text-body tabular-nums outline-none placeholder:text-faint focus:border-rose/60',
        done && 'bg-rose/15',
      )}
      placeholder={placeholder}
      value={text}
      onFocus={(e) => {
        focused.current = true
        e.target.select()
      }}
      onBlur={() => {
        focused.current = false
        setText(value == null ? '' : fmtDec(value))
      }}
      onChange={(e) => {
        const t = e.target.value.replace(/[^0-9.,]/g, '')
        setText(t)
        onChange(parseNum(t))
      }}
    />
  )
}

function NoteSheet({ open, onClose, initial, onSave }: { open: boolean; onClose: () => void; initial: string; onSave: (t: string) => void }) {
  const [text, setText] = useState(initial)
  useEffect(() => {
    if (open) setText(initial)
  }, [open, initial])
  return (
    <Sheet open={open} onClose={onClose} title="Notitie">
      <form
        className="space-y-sm"
        onSubmit={(e) => {
          e.preventDefault()
          onSave(text.trim())
          onClose()
        }}
      >
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Bijv. stoel op stand 4" autoFocus />
        <Button type="submit" block>
          Opslaan
        </Button>
      </form>
    </Sheet>
  )
}

