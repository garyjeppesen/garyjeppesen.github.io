/** Tiny Web Audio beeps — no asset files required. */

let ctx: AudioContext | null = null

function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null
  try {
    if (!ctx) ctx = new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

function tone(
  freq: number,
  dur: number,
  type: OscillatorType = 'square',
  gain = 0.055,
  when = 0,
) {
  const c = ac()
  if (!c) return
  const t0 = c.currentTime + when
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.value = freq
  g.gain.setValueAtTime(gain, t0)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  o.connect(g)
  g.connect(c.destination)
  o.start(t0)
  o.stop(t0 + dur + 0.02)
}

/** Call once on user gesture so browsers unlock audio. */
export function unlockAudio() {
  const c = ac()
  if (!c) return
  const b = c.createBuffer(1, 1, 22050)
  const s = c.createBufferSource()
  s.buffer = b
  s.connect(c.destination)
  s.start(0)
}

export const sfx = {
  move: () => tone(180, 0.04, 'triangle', 0.035),
  rotate: () => tone(320, 0.05, 'square', 0.04),
  drop: () => tone(90, 0.08, 'triangle', 0.05),
  lock: () => tone(140, 0.06, 'square', 0.045),
  clear: () => {
    tone(420, 0.09, 'square', 0.055)
    tone(560, 0.11, 'square', 0.045, 0.06)
  },
  tetris: () => {
    tone(440, 0.09, 'square', 0.06)
    tone(554, 0.09, 'square', 0.055, 0.07)
    tone(659, 0.14, 'square', 0.05, 0.14)
  },
  eat: () => tone(520, 0.08, 'square', 0.05),
  bonus: () => {
    tone(660, 0.07, 'sine', 0.05)
    tone(880, 0.12, 'sine', 0.045, 0.05)
  },
  boom: () => tone(110, 0.14, 'sawtooth', 0.055),
  power: () => {
    tone(300, 0.06, 'sine', 0.05)
    tone(500, 0.09, 'sine', 0.045, 0.05)
  },
  life: () => tone(700, 0.16, 'sine', 0.05),
  die: () => {
    tone(220, 0.12, 'sawtooth', 0.06)
    tone(110, 0.2, 'sawtooth', 0.05, 0.08)
  },
  level: () => {
    tone(523, 0.08, 'square', 0.05)
    tone(659, 0.08, 'square', 0.05, 0.07)
    tone(784, 0.14, 'square', 0.05, 0.14)
  },
  pause: () => tone(250, 0.05, 'triangle', 0.04),
  click: () => tone(400, 0.035, 'triangle', 0.035),
  shoot: () => tone(680, 0.04, 'square', 0.035),
  thrust: () => tone(60, 0.05, 'sawtooth', 0.025),
  warn: () => tone(180, 0.12, 'sawtooth', 0.04),
  hit: () => tone(240, 0.05, 'triangle', 0.04),
}
