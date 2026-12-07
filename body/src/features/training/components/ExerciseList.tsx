import { useMemo, useState } from 'react'
import { Check, Dumbbell } from 'lucide-react'
import { Chip, EmptyState, SearchInput } from '@/components/ui'
import type { Equipment, Exercise, MuscleGroup } from '@/db/types'
import { cn } from '@/lib/cn'
import { EQUIPMENT_LABEL, MUSCLE_LABEL } from '../data/exercises'

const MUSCLE_FILTERS: MuscleGroup[] = ['borst', 'rug', 'schouders', 'biceps', 'triceps', 'quadriceps', 'hamstrings', 'billen', 'kuiten', 'buik', 'onderarmen', 'trapezius', 'onderrug', 'adductoren', 'abductoren', 'volledig-lichaam', 'cardio']
const EQUIPMENT_FILTERS: Equipment[] = ['barbell', 'dumbbell', 'machine', 'kabel', 'lichaamsgewicht', 'kettlebell', 'overig']

const norm = (s: string) => s.toLocaleLowerCase('nl').normalize('NFD').replace(/[̀-ͯ]/g, '')

export function filterExercises(list: Exercise[], q: string, muscle?: MuscleGroup, equipment?: Equipment) {
  const words = norm(q).split(/\s+/).filter(Boolean)
  return list.filter((e) => {
    if (muscle && e.primary !== muscle && !e.secondary.includes(muscle)) return false
    if (equipment && e.equipment !== equipment) return false
    const hay = norm(`${e.name} ${MUSCLE_LABEL[e.primary]} ${EQUIPMENT_LABEL[e.equipment]}`)
    return words.every((w) => hay.includes(w))
  })
}

/** Doorzoekbare, filterbare lijst met oefeningen */
export function ExerciseList({
  exercises,
  selected,
  onPick,
}: {
  exercises: Exercise[]
  selected?: Set<string>
  onPick: (e: Exercise) => void
}) {
  const [q, setQ] = useState('')
  const [muscle, setMuscle] = useState<MuscleGroup>()
  const [equipment, setEquipment] = useState<Equipment>()
  const results = useMemo(() => filterExercises(exercises, q, muscle, equipment), [exercises, q, muscle, equipment])

  return (
    <div className="space-y-sm">
      <div className="sticky top-0 z-10 -mx-md space-y-xs bg-midnight/80 px-md pb-xs pt-xs backdrop-blur-xl">
        <SearchInput placeholder="Zoek een oefening…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="-mx-md flex gap-xs overflow-x-auto px-md pb-1 [scrollbar-width:none]">
          {MUSCLE_FILTERS.map((m) => (
            <Chip key={m} active={muscle === m} onClick={() => setMuscle(muscle === m ? undefined : m)}>
              {MUSCLE_LABEL[m]}
            </Chip>
          ))}
        </div>
        <div className="-mx-md flex gap-xs overflow-x-auto px-md [scrollbar-width:none]">
          {EQUIPMENT_FILTERS.map((m) => (
            <Chip key={m} active={equipment === m} onClick={() => setEquipment(equipment === m ? undefined : m)}>
              {EQUIPMENT_LABEL[m]}
            </Chip>
          ))}
        </div>
      </div>

      {results.length === 0 ? (
        <EmptyState icon={<Dumbbell />} title="Niets gevonden" text="Probeer een andere zoekterm of filter, of maak een eigen oefening." />
      ) : (
        <ul className="glass overflow-hidden rounded-card">
          {results.map((e) => {
            const isSel = selected?.has(e.id)
            return (
              <li key={e.id} className="border-b border-line last:border-b-0">
                <button type="button" onClick={() => onPick(e)} className={cn('flex min-h-14 w-full items-center gap-sm px-md py-xs text-left active:bg-white/5', isSel && 'bg-rose/10')}>
                  <span className={cn('grid size-10 shrink-0 place-items-center rounded-full border border-line text-caption font-semibold', isSel ? 'bg-rose-glow text-mist' : 'bg-pink-plum text-blush')}>
                    {isSel ? <Check className="size-5" /> : e.name.charAt(0)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body">{e.name}</span>
                    <span className="block truncate text-caption text-muted">
                      {MUSCLE_LABEL[e.primary]} · {EQUIPMENT_LABEL[e.equipment]}
                      {e.custom && ' · eigen'}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
