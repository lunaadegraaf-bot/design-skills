import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'
import { Search } from 'lucide-react'
import { cn } from '@/lib/cn'

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label?: string
  suffix?: ReactNode
  hint?: string
}

const field =
  'glass min-h-12 w-full rounded-2xl px-md text-body text-mist placeholder:text-faint outline-none transition-shadow focus:border-rose/60 focus:shadow-glow-strong'

export const Input = forwardRef<HTMLInputElement, Props>(function Input(
  { label, suffix, hint, className, id, ...rest },
  ref,
) {
  const inputId = id ?? (label ? `in-${label.replace(/\s+/g, '-').toLowerCase()}` : undefined)
  return (
    <label className="block" htmlFor={inputId}>
      {label && <span className="mb-xs block text-caption text-muted">{label}</span>}
      <span className="relative block">
        <input ref={ref} id={inputId} className={cn(field, suffix ? 'pr-14' : undefined, className)} {...rest} />
        {suffix && (
          <span className="pointer-events-none absolute inset-y-0 right-md flex items-center text-caption text-muted">
            {suffix}
          </span>
        )}
      </span>
      {hint && <span className="mt-xs block text-caption text-faint">{hint}</span>}
    </label>
  )
})

/** Getalveld met numeriek toetsenbord */
export const NumberInput = forwardRef<HTMLInputElement, Props & { decimal?: boolean }>(function NumberInput(
  { decimal = true, ...rest },
  ref,
) {
  return <Input ref={ref} type="text" inputMode={decimal ? 'decimal' : 'numeric'} pattern="[0-9]*[.,]?[0-9]*" {...rest} />
})

export function SearchInput({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <span className="relative block">
      <Search className="pointer-events-none absolute left-md top-1/2 size-5 -translate-y-1/2 text-muted" />
      <input type="search" className={cn(field, 'rounded-pill pl-12', className)} {...rest} />
    </span>
  )
}
