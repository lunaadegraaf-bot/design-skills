import { Link } from 'react-router-dom'
import { Palette, UserRound } from 'lucide-react'
import { Button } from '@/components/ui'
import { Placeholder } from '../Placeholder'

export function ProfilePage() {
  return (
    <Placeholder
      title="Profiel"
      icon={<UserRound />}
      phase={2}
      text="Je gegevens, doelen, macro's, instellingen en backup (export/import)."
    >
      <Link to="/componenten" className="mt-sm block">
        <Button variant="secondary" block>
          <Palette /> Componentenbibliotheek
        </Button>
      </Link>
    </Placeholder>
  )
}
