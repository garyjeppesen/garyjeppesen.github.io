/**
 * Seasonal backdrop effects. In "auto" the effect follows the calendar; outside every
 * window there is no seasonal effect. Add a season by adding a row to SEASONS.
 */

export type EffectId = 'snow' | 'fireworks' | 'hearts' | 'shamrocks' | 'petals' | 'leaves' | 'bats'

/** 'auto' follows the date, 'off' shows nothing, an EffectId always shows that effect. */
export type SeasonalPref = 'auto' | 'off' | EffectId

type Season = {
  effect: EffectId
  label: string
  /** Inclusive month/day range; may wrap past the new year. */
  from: [number, number]
  to: [number, number]
}

// Earlier rows win when windows overlap (New Year fireworks beat Christmas snow).
export const SEASONS: Season[] = [
  { effect: 'fireworks', label: 'New Year', from: [12, 31], to: [1, 2] },
  { effect: 'snow', label: 'Christmas', from: [12, 1], to: [12, 30] },
  { effect: 'hearts', label: 'Valentine’s Day', from: [2, 7], to: [2, 14] },
  { effect: 'shamrocks', label: 'St. Patrick’s Day', from: [3, 14], to: [3, 17] },
  { effect: 'petals', label: 'Spring', from: [3, 20], to: [4, 15] },
  { effect: 'fireworks', label: 'Fourth of July', from: [7, 1], to: [7, 5] },
  { effect: 'bats', label: 'Halloween', from: [10, 24], to: [10, 31] },
  { effect: 'leaves', label: 'Thanksgiving', from: [11, 1], to: [11, 28] },
]

export const EFFECT_LABELS: Record<EffectId, string> = {
  snow: 'Snow',
  fireworks: 'Fireworks',
  hearts: 'Hearts',
  shamrocks: 'Shamrocks',
  petals: 'Spring petals',
  leaves: 'Autumn leaves',
  bats: 'Bats',
}

function inRange(m: number, d: number, from: [number, number], to: [number, number]): boolean {
  const v = m * 100 + d
  const a = from[0] * 100 + from[1]
  const b = to[0] * 100 + to[1]
  return a <= b ? v >= a && v <= b : v >= a || v <= b
}

export function seasonFor(date = new Date()): Season | null {
  const m = date.getMonth() + 1
  const d = date.getDate()
  return SEASONS.find((s) => inRange(m, d, s.from, s.to)) ?? null
}

export function activeEffect(pref: SeasonalPref, date = new Date()): EffectId | null {
  if (pref === 'off') return null
  if (pref === 'auto') return seasonFor(date)?.effect ?? null
  return pref
}

export function isSeasonalPref(v: unknown): v is SeasonalPref {
  return v === 'auto' || v === 'off' || (typeof v === 'string' && v in EFFECT_LABELS)
}
