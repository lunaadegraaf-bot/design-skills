import type { ButtonHTMLAttributes } from 'react'
import { Plus } from 'lucide-react'
import { cn } from '@/lib/cn'

type Variant = 'primary' | 'secondary' | 'ghost'
type Size = 'md' | 'lg' | 'sm'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  size?: Size
  block?: boolean
}

const base =
  'inline-flex select-none items-center whitespace-nowrap justify-center gap-xs rounded-pill font-semibold transition-[transform,box-shadow,background-color,opacity] duration-150 ease-soft active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-[18px]'

const variants: Record<Variant, string> = {
  primary: 'bg-rose-glow text-mist shadow-glow-strong hover:brightness-110 active:shadow-glow',
  secondary: 'glass text-mist active:bg-plum',
  ghost: 'border border-line text-mist active:bg-white/5',
}

const sizes: Record<Size, string> = {
  sm: 'min-h-11 px-md text-caption',
  md: 'min-h-12 px-md text-body',
  lg: 'min-h-14 px-md text-body',
}

export function Button({ variant = 'primary', size = 'md', block, className, type = 'button', ...rest }: Props) {
  return (
    <button
      type={type}
      className={cn(base, variants[variant], sizes[size], block && 'w-full', className)}
      {...rest}
    />
  )
}

/** Ronde plus-knop voor snelle acties */
export function FabButton({
  className,
  label,
  size = 56,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; size?: number }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-rose-glow text-mist shadow-glow-strong transition-transform duration-150 ease-soft active:scale-90',
        className,
      )}
      style={{ width: size, height: size }}
      {...rest}
    >
      <Plus className="size-1/2" strokeWidth={2.2} />
    </button>
  )
}

/** Klein rond icoonknopje (44px tikdoel) */
export function IconButton({
  className,
  label,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        'inline-flex size-11 items-center justify-center rounded-full text-blush transition-transform duration-150 active:scale-90 active:bg-white/5 [&_svg]:size-[22px]',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}
