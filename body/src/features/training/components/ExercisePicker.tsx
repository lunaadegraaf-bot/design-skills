import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button, FullScreen, IconButton } from '@/components/ui'
import { useExercises } from '../store'
import { ExerciseList } from './ExerciseList'
import { ExerciseForm } from './ExerciseForm'

/** Kies één of meer oefeningen. Bij `single` sluit hij direct na de keuze. */
export function ExercisePicker({
  open,
  onClose,
  onDone,
  single,
  title,
}: {
  open: boolean
  onClose: () => void
  onDone: (ids: string[]) => void
  single?: boolean
  title?: string
}) {
  const exercises = useExercises()
  const [sel, setSel] = useState<string[]>([])
  const [creating, setCreating] = useState(false)
  const close = () => {
    setSel([])
    onClose()
  }
  return (
    <FullScreen
      open={open}
      onClose={close}
      title={title ?? (single ? 'Kies een oefening' : 'Oefeningen toevoegen')}
      action={
        <IconButton label="Eigen oefening maken" onClick={() => setCreating(true)}>
          <Plus />
        </IconButton>
      }
      footer={
        !single && (
          <Button
            block
            size="lg"
            disabled={!sel.length}
            onClick={() => {
              onDone(sel)
              close()
            }}
          >
            {sel.length ? `${sel.length} oefening${sel.length > 1 ? 'en' : ''} toevoegen` : 'Kies oefeningen'}
          </Button>
        )
      }
    >
      <ExerciseList
        exercises={exercises}
        selected={new Set(sel)}
        onPick={(e) => {
          if (single) {
            onDone([e.id])
            close()
            return
          }
          setSel((s) => (s.includes(e.id) ? s.filter((x) => x !== e.id) : [...s, e.id]))
        }}
      />
      <ExerciseForm
        open={creating}
        onClose={() => setCreating(false)}
        onSaved={(id) => {
          if (single) {
            onDone([id])
            close()
          } else setSel((s) => [...s, id])
        }}
      />
    </FullScreen>
  )
}
