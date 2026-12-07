/** Zachte roze lichtgolven op de achtergrond, heel subtiel. */
export function AmbientBackground() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-midnight">
      <div
        className="absolute -right-32 -top-40 h-[420px] w-[420px] rounded-full opacity-[0.22] blur-3xl"
        style={{ background: 'radial-gradient(circle, var(--color-rose) 0%, var(--color-mauve) 45%, transparent 70%)' }}
      />
      <div
        className="absolute -bottom-48 -left-40 h-[460px] w-[460px] rounded-full opacity-[0.16] blur-3xl"
        style={{ background: 'radial-gradient(circle, var(--color-mauve) 0%, var(--color-plum) 55%, transparent 75%)' }}
      />
      <svg className="absolute -top-10 left-0 h-56 w-full opacity-[0.10]" viewBox="0 0 390 220" preserveAspectRatio="none">
        <path d="M0 140 C 90 60, 200 200, 390 40 L390 0 L0 0 Z" fill="url(#wave)" />
        <defs>
          <linearGradient id="wave" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--color-plum)" />
            <stop offset="1" stopColor="var(--color-rose)" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  )
}
