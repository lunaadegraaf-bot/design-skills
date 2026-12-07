import { Dumbbell } from 'lucide-react'
import { Placeholder } from '../Placeholder'

export function TrainingPage() {
  return (
    <Placeholder
      title="Training"
      icon={<Dumbbell />}
      phase={3}
      text="Oefeningenbibliotheek, routines, actieve training met 'vorige keer' en je records."
    />
  )
}
