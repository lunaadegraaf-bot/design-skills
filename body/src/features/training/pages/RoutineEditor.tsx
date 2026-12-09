import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { DndContext, PointerSensor, TouchSensor, KeyboardSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ChevronLeft, GripVertical, Minus, Plus, Trash2 } from 'lucide-react'
import { Button, Card, IconButton, Input, toast } from '@/components/ui'
import { db } from '@/db/db'
import type { RoutineExercise } from '@/db/types'
import { useSettings } from '@/db/repo'
import { newId } from '@/lib/id'
import { cn } from '@/lib/cn'
import { ExercisePicker } from '../components/ExercisePicker'
import { useExerciseMap, saveRoutine } from '../store'
import { MUSCLE_LABEL } from '../data/exercises'

type Item = RoutineExercise & { key: string }

export function RoutineEditor() {
  const { id } = useParams()
  const isNew = !id || id === 'nieuw'
  const nav = useNavigate()
  const settings = useSettings()
  const exMap = useExerciseMap()
  const [name, setName] = useState('')
  const [notes, setNotes] = useState('')
  const [items, setItems] = useState<Item[]>([])
  const [picking, setPicking] = useState(false)
  const [loaded, setLoaded] = useState(isNew)

  useEffect(() => {
    if (isNew) return
    void db.routines.get(id!).then((r) => {
      if (!r) return nav('/training', { replace: true })
      setName(r.name)
      setNotes(r.notes ?? '')
      setItems(r.exercises.map((e) => ({ ...e, key: newId() })))
      setLoaded(true)
    })
  }, [id, isNew, nav])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e
    if (!over || active.id === over.id) return
    setItems((list) => arrayMove(list, list.findIndex((i) => i.key === active.id), list.findIndex((i) => i.key === over.id)))
  }

  const patch = (key: string, p: Partial<Item>) => setItems((l) => l.map((i) => (i.key === key ? { ...i, ...p } : i)))

  async function save() {
    if (!name.trim() || !items.length) return
    await saveRoutine({ id: isNew ? undefined : id, name: name.trim(), notes: notes.trim() || undefined, exercises: items.map(({ key: _k, ...r }) => r) })
    toast('Training opgeslagen')
    nav('/training', { replace: true })
  }

  if (!loaded) return null

  return (
    <div className="space-y-sm pb-lg">
      <header className="flex items-center gap-xs pb-xs pt-lg">
        <IconButton label="Terug" onClick={() => nav(-1)}>
          <ChevronLeft />
        </IconButton>
        <h1 className="flex-1 text-title">{isNew ? 'Nieuwe training' : 'Training bewerken'}</h1>
        <Button size="sm" onClick={() => void save()} disabled={!name.trim() || !items.length}>
          Opslaan
        </Button>
      </header>

      <Input label="Naam" placeholder="Bijv. Push, Pull of Legs" value={name} onChange={(e) => setName(e.target.value)} />

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={items.map((i) => i.key)} strategy={verticalListSortingStrategy}>
          <div className="space-y-sm">
            {items.map((it) => {
              const ex = exMap.get(it.exerciseId)
              return (
                <SortableRow key={it.key} id={it.key}>
                  {(handle) => (
                    <Card className="!p-sm">
                      <div className="flex items-center gap-xs">
                        <button type="button" aria-label="Verslepen" className="grid size-11 shrink-0 touch-none place-items-center text-muted" {...handle}>
                          <GripVertical className="size-5" />
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-body font-semibold">{ex?.name ?? 'Onbekende oefening'}</p>
                          <p className="text-caption text-muted">{ex ? MUSCLE_LABEL[ex.primary] : ''}</p>
                        </div>
                        <IconButton label="Verwijderen" className="!text-muted" onClick={() => setItems((l) => l.filter((i) => i.key !== it.key))}>
                          <Trash2 />
                        </IconButton>
                      </div>
                      <div className="mt-xs grid grid-cols-3 gap-xs">
                        <Stepper label="Sets" value={it.sets} min={1} max={12} onChange={(v) => patch(it.key, { sets: v })} />
                        <label className="block">
                          <span className="mb-1 block text-center text-[11px] text-muted">Doelreps</span>
                          <input
                            className="glass h-11 w-full rounded-xl text-center text-body outline-none focus:border-rose/60"
                            inputMode="text"
                            value={it.targetReps}
                            placeholder="8-12"
                            onChange={(e) => patch(it.key, { targetReps: e.target.value.replace(/[^0-9\-–]/g, '') })}
                          />
                        </label>
                        <Stepper label="Rust" value={it.restSec} min={0} max={600} step={15} format={fmtRest} onChange={(v) => patch(it.key, { restSec: v })} />
                      </div>
                    </Card>
                  )}
                </SortableRow>
              )
            })}
          </div>
        </SortableContext>
      </DndContext>

      <Button variant="secondary" block onClick={() => setPicking(true)}>
        <Plus /> Oefeningen toevoegen
      </Button>

      <Input label="Notitie (optioneel)" placeholder="Bijv. focus op langzame excentrische fase" value={notes} onChange={(e) => setNotes(e.target.value)} />

      <ExercisePicker
        open={picking}
        onClose={() => setPicking(false)}
        onDone={(ids) =>
          setItems((l) => [...l, ...ids.map((exerciseId) => ({ key: newId(), exerciseId, sets: 3, targetReps: '8-12', restSec: settings.defaultRestSec }))])
        }
      />
    </div>
  )
}

export const fmtRest = (s: number) => (s === 0 ? 'Geen' : s < 60 ? `${s}s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`)

function Stepper({ label, value, min, max, step = 1, format = String, onChange }: { label: string; value: number; min: number; max: number; step?: number; format?: (n: number) => string; onChange: (n: number) => void }) {
  return (
    <div>
      <span className="mb-1 block text-center text-[11px] text-muted">{label}</span>
      <div className="glass flex h-11 items-center justify-between rounded-xl">
        <button type="button" aria-label={`${label} minder`} className="grid h-full w-9 place-items-center text-blush active:scale-90 disabled:opacity-30" disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}>
          <Minus className="size-4" />
        </button>
        <span className="text-body tabular-nums">{format(value)}</span>
        <button type="button" aria-label={`${label} meer`} className="grid h-full w-9 place-items-center text-blush active:scale-90 disabled:opacity-30" disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}>
          <Plus className="size-4" />
        </button>
      </div>
    </div>
  )
}

export function SortableRow({ id, children }: { id: string; children: (handle: Record<string, unknown>) => React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('relative', isDragging && 'z-10 scale-[1.02] opacity-90 [&>div]:shadow-glow-strong')}
    >
      {children({ ...attributes, ...listeners })}
    </div>
  )
}
