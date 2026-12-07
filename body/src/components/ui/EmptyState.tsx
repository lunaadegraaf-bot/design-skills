import type { ReactNode } from 'react'

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-sm px-md py-lg text-center">
      <div className="grid size-14 place-items-center rounded-full border border-line bg-pink-plum text-blush shadow-glow [&_svg]:size-6">
        {icon}
      </div>
      <div>
        <p className="text-title">{title}</p>
        <p className="mt-1 text-caption text-muted">{text}</p>
      </div>
      {action}
    </div>
  )
}
