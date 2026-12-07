import { TrendingUp } from 'lucide-react'
import { Placeholder } from '../Placeholder'

export function ProgressPage() {
  return (
    <Placeholder
      title="Voortgang"
      icon={<TrendingUp />}
      phase={5}
      text="Gewicht met trendlijn, trainingsvolume, inname per week en al je records."
    />
  )
}
