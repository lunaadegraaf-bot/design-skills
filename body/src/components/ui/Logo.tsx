import { useId } from 'react'
import { LOGO_PATH, LOGO_VIEWBOX } from './logoPath'

type Props = {
  /** 'mist' = Mist White, 'rose' = roze gradient */
  variant?: 'mist' | 'rose'
  className?: string
  title?: string
}

/** Het handgeschreven woordmerk "body" als vector. */
export function Logo({ variant = 'mist', className, title = 'body' }: Props) {
  const id = useId()
  return (
    <svg viewBox={LOGO_VIEWBOX} className={className} role="img" aria-label={title}>
      {variant === 'rose' && (
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--color-blush)" />
            <stop offset="1" stopColor="var(--color-rose)" />
          </linearGradient>
        </defs>
      )}
      <path
        d={LOGO_PATH}
        fillRule="evenodd"
        fill={variant === 'rose' ? `url(#${id})` : 'var(--color-mist)'}
      />
    </svg>
  )
}
