import { Salad } from 'lucide-react'
import { Placeholder } from '../Placeholder'

export function NutritionPage() {
  return (
    <Placeholder
      title="Voeding"
      icon={<Salad />}
      phase={4}
      text="Dagoverzicht, zoeken via Open Food Facts, barcodescanner en eigen producten."
    />
  )
}
