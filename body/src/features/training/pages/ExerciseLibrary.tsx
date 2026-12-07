import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, Plus } from 'lucide-react'
import { IconButton } from '@/components/ui'
import { ExerciseList } from '../components/ExerciseList'
import { ExerciseForm } from '../components/ExerciseForm'
import { useExercises } from '../store'

export function ExerciseLibrary() {
  const nav = useNavigate()
  const exercises = useExercises()
  const [creating, setCreating] = useState(false)
  return (
    <div className="pb-lg">
      <header className="flex items-center gap-xs pb-xs pt-lg">
        <IconButton label="Terug" onClick={() => nav(-1)}>
          <ChevronLeft />
        </IconButton>
        <div className="flex-1">
          <h1 className="text-title">Oefeningen</h1>
          <p className="text-caption text-muted">{exercises.length} oefeningen</p>
        </div>
        <IconButton label="Eigen oefening maken" onClick={() => setCreating(true)}>
          <Plus />
        </IconButton>
      </header>
      <ExerciseList exercises={exercises} onPick={(e) => nav(`/training/oefeningen/${e.id}`)} />
      <ExerciseForm open={creating} onClose={() => setCreating(false)} onSaved={(id) => nav(`/training/oefeningen/${id}`)} />
    </div>
  )
}
