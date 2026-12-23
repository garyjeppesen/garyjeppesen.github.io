import { isSeasonalPref, type SeasonalPref } from './seasons'

export type DeskTheme = 'desk' | 'night'

export type JepposPrefs = {
  neuralField: boolean
  glassBlur: boolean
  theme: DeskTheme
  /** Seasonal backdrop: 'auto' follows the calendar, 'off', or one effect to preview. */
  seasonal: SeasonalPref
}

export const PREFS_DEFAULT: JepposPrefs = {
  neuralField: false,
  glassBlur: false,
  theme: 'desk',
  seasonal: 'auto',
}

const KEY = 'jeppos.prefs'

function parseTheme(v: unknown): DeskTheme {
  return v === 'night' ? 'night' : 'desk'
}

export function loadPrefs(): JepposPrefs {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { ...PREFS_DEFAULT }
    const parsed = JSON.parse(raw) as Partial<JepposPrefs>
    return {
      neuralField: Boolean(parsed.neuralField),
      glassBlur: Boolean(parsed.glassBlur),
      theme: parseTheme(parsed.theme),
      seasonal: isSeasonalPref(parsed.seasonal) ? parsed.seasonal : 'auto',
    }
  } catch {
    return { ...PREFS_DEFAULT }
  }
}

export function savePrefs(prefs: JepposPrefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs))
  } catch {
    /* ignore */
  }
}

export function applyPrefsToDom(prefs: JepposPrefs) {
  document.documentElement.dataset.neural = prefs.neuralField ? '1' : '0'
  document.documentElement.dataset.glass = prefs.glassBlur ? '1' : '0'
  document.documentElement.dataset.theme = prefs.theme
}

applyPrefsToDom(loadPrefs())
