// Geluid en trilling aan het einde van de rusttijd.
// iOS staat audio pas toe na een tik van de gebruiker, dus unlockAudio() wordt bij het afvinken aangeroepen.

let ctx: AudioContext | null = null

export function unlockAudio() {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    ctx ??= new AC()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    /* geen audio beschikbaar */
  }
}

export function restDoneSignal() {
  navigator.vibrate?.([180, 80, 180])
  if (!ctx) return
  const t0 = ctx.currentTime
  ;[0, 0.22].forEach((offset, i) => {
    const osc = ctx!.createOscillator()
    const gain = ctx!.createGain()
    osc.type = 'sine'
    osc.frequency.value = i === 0 ? 880 : 1175
    gain.gain.setValueAtTime(0.0001, t0 + offset)
    gain.gain.exponentialRampToValueAtTime(0.25, t0 + offset + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + 0.2)
    osc.connect(gain).connect(ctx!.destination)
    osc.start(t0 + offset)
    osc.stop(t0 + offset + 0.22)
  })
}
