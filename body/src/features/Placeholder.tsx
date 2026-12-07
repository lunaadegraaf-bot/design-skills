import type { ReactNode } from 'react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card, EmptyState } from '@/components/ui'

export function Placeholder({ title, icon, phase, text, children }: { title: string; icon: ReactNode; phase: number; text: string; children?: ReactNode }) {
  return (
    <>
      <PageHeader title={title} />
      <Card>
        <EmptyState icon={icon} title={`Komt in fase ${phase}`} text={text} />
      </Card>
      {children}
    </>
  )
}
