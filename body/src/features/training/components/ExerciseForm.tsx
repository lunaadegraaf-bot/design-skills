import { useEffect, useState } from 'react'
import { Button, Chip, Input, Sheet } from '@/components/ui'
import type { Equipment, Exercise, MuscleGroup } from '@/db/types'
import { EQUIPMENT_LABEL, MUSCLE_LABEL } from '../data/exercises'
import { saveCustomExercise } from '../store'

/** Eigen oefening aanmaken of bewerken */
export function ExerciseForm({ open, onClose, onSaved, initial }: { open: boolean; onClose: () => void; onSaved?: (id: string) => void; initial?: Exercise }) {
  const [name, setName] = useState('')
  const [primary, setPrimary] = useState<MuscleGroup>('borst')
  const [secondary, setSecondary] = useState<MuscleGroup[]>([])
  const [equipment, setEquipment] = useState<Equipment>('dumbbell')

  useEffect(() => {
    if (!open) return
    setName(initial?.name ?? '')
    setPrimary(initial?.primary ?? 'borst')
    setSecondary(initial?.secondary ?? [])
    setEquipment(initial?.equipment ?? 'dumbbell')
  }, [open, initial])

  const muscles = Object.keys(MUSCLE_LABEL) as MuscleGroup[]
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'Oefening bewerken' : 'Eigen oefening'}>
      <form
        className="max-h-[72dvh] space-y-md overflow-y-auto pb-xs"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!name.trim()) return
          const id = await saveCustomExercise({ id: initial?.id, name: name.trim(), primary, secondary: secondary.filter((m) => m !== primary), equipment })
          onSaved?.(id)
          onClose()
        }}
      >
        <Input label="Naam" placeholder="Bijv. Kabel-fly zittend" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        <Group label="Spiergroep">
          {muscles.map((m) => (
            <Chip key={m} active={primary === m} onClick={() => setPrimary(m)}>
              {MUSCLE_LABEL[m]}
            </Chip>
          ))}
        </Group>
        <Group label="Secundaire spiergroepen (optioneel)">
          {muscles
            .filter((m) => m !== primary)
            .map((m) => (
              <Chip key={m} active={secondary.includes(m)} onClick={() => setSecondary((s) => (s.includes(m) ? s.filter((x) => x !== m) : [...s, m]))}>
                {MUSCLE_LABEL[m]}
              </Chip>
            ))}
        </Group>
        <Group label="Materiaal">
          {(Object.keys(EQUIPMENT_LABEL) as Equipment[]).map((m) => (
            <Chip key={m} active={equipment === m} onClick={() => setEquipment(m)}>
              {EQUIPMENT_LABEL[m]}
            </Chip>
          ))}
        </Group>
        <Button type="submit" block disabled={!name.trim()}>
          Opslaan
        </Button>
      </form>
    </Sheet>
  )
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <span className="mb-xs block text-caption text-muted">{label}</span>
      <div className="flex flex-wrap gap-xs">{children}</div>
    </div>
  )
}
