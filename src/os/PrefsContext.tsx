import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  applyPrefsToDom,
  loadPrefs,
  savePrefs,
  type JepposPrefs,
} from './prefs'

type PrefsApi = {
  prefs: JepposPrefs
  setPref: <K extends keyof JepposPrefs>(key: K, value: JepposPrefs[K]) => void
  setPrefs: (next: JepposPrefs) => void
}

const PrefsContext = createContext<PrefsApi | null>(null)

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefsState] = useState<JepposPrefs>(() => loadPrefs())

  const setPrefs = useCallback((next: JepposPrefs) => {
    setPrefsState(next)
    savePrefs(next)
    applyPrefsToDom(next)
  }, [])

  const setPref = useCallback(
    <K extends keyof JepposPrefs>(key: K, value: JepposPrefs[K]) => {
      setPrefsState((prev) => {
        const next = { ...prev, [key]: value }
        savePrefs(next)
        applyPrefsToDom(next)
        return next
      })
    },
    [],
  )

  const api = useMemo(
    () => ({ prefs, setPref, setPrefs }),
    [prefs, setPref, setPrefs],
  )

  return <PrefsContext.Provider value={api}>{children}</PrefsContext.Provider>
}

export function usePrefs() {
  const ctx = useContext(PrefsContext)
  if (!ctx) throw new Error('usePrefs outside provider')
  return ctx
}
