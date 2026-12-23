import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
  type ReactNode,
} from 'react'
import { APPS, type AppId, type OsWindow } from './types'

type State = {
  booted: boolean
  windows: OsWindow[]
  topZ: number
  time: string
}

type Action =
  | { type: 'BOOTED' }
  | { type: 'OPEN'; appId: AppId }
  | { type: 'FOCUS'; instanceId: string }
  | { type: 'CLOSE'; instanceId: string }
  | { type: 'MINIMIZE'; instanceId: string }
  | { type: 'RESTORE'; instanceId: string }
  | { type: 'MOVE'; instanceId: string; x: number; y: number }
  | { type: 'RESIZE'; instanceId: string; w: number; h: number }
  | { type: 'TICK'; time: string }

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}

function placeWindow(appId: AppId, index: number) {
  const meta = APPS[appId]
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1400
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900
  const mobile = vw < 720
  const stageTop = 52
  const stageBottom = 118
  // .desktop-stage already has left: 420px — window x/y are relative to that stage.
  const stageLeft = vw >= 960 ? 420 : 0
  const stageEl =
    typeof document !== 'undefined'
      ? document.querySelector('.desktop-stage')
      : null
  const stageW = stageEl
    ? stageEl.clientWidth
    : vw -
      stageLeft -
      (typeof document !== 'undefined' &&
      document.documentElement.dataset.sysRight === '1'
        ? 420
        : 0)
  const stageH = vh - stageTop - stageBottom

  if (mobile) {
    return {
      x: 6,
      y: 4,
      w: Math.max(280, stageW - 12),
      h: Math.max(320, stageH - 8),
    }
  }

  const pad = 16
  const workW = stageW - pad * 2
  const workH = stageH - pad
  const cascadeW = Math.min(700, workW * 0.88)
  const baseX = pad
  const baseY = pad
  const stepX = 56
  const stepY = 40

  const slots: Partial<Record<AppId, { x: number; y: number; w: number; h: number }>> = {
    ask: {
      x: baseX,
      y: baseY,
      w: Math.min(meta.defaultSize.w, cascadeW * 0.8),
      h: Math.min(meta.defaultSize.h, workH * 0.88),
    },
    resume: {
      x: baseX + stepX,
      y: baseY + stepY,
      w: Math.min(meta.defaultSize.w, cascadeW * 0.9),
      h: Math.min(meta.defaultSize.h, workH * 0.9),
    },
    links: {
      x: baseX + stepX * 2,
      y: baseY + stepY * 2,
      w: Math.min(meta.defaultSize.w, cascadeW),
      h: Math.min(meta.defaultSize.h, workH * 0.84),
    },
    dual: {
      x: baseX + 20,
      y: baseY + workH * 0.22,
      w: Math.min(meta.defaultSize.w, workW * 0.45),
      h: Math.min(meta.defaultSize.h, workH * 0.6),
    },
    build: {
      x: baseX + stepX * 1.4,
      y: baseY + workH * 0.16,
      w: Math.min(meta.defaultSize.w, workW * 0.48),
      h: Math.min(meta.defaultSize.h, workH * 0.62),
    },
    ledger: {
      x: baseX + stepX * 0.6,
      y: baseY + 8,
      w: Math.min(meta.defaultSize.w, workW * 0.82),
      h: Math.min(meta.defaultSize.h, workH * 0.92),
    },
    metrix: {
      x: baseX + stepX,
      y: baseY + workH * 0.24,
      w: Math.min(meta.defaultSize.w, workW * 0.4),
      h: Math.min(meta.defaultSize.h, workH * 0.52),
    },
    mail: {
      x: baseX + stepX * 1.6,
      y: baseY + workH * 0.08,
      w: Math.min(meta.defaultSize.w, workW * 0.42),
      h: Math.min(meta.defaultSize.h, workH * 0.72),
    },
    photos: {
      x: baseX + stepX,
      y: baseY + stepY,
      w: Math.min(meta.defaultSize.w, cascadeW * 0.92),
      h: Math.min(meta.defaultSize.h, workH * 0.86),
    },
    arcade: {
      x: baseX + 12,
      y: baseY + 8,
      w: Math.min(meta.defaultSize.w, workW * 0.96),
      h: Math.min(meta.defaultSize.h, workH * 0.94),
    },
    settings: {
      x: baseX + stepX * 2,
      y: baseY + workH * 0.18,
      w: Math.min(meta.defaultSize.w, workW * 0.4),
      h: Math.min(meta.defaultSize.h, workH * 0.55),
    },
  }

  // Reading-heavy windows open centred on the whole screen, over the side panels
  // (the panels sit beneath windows), instead of squeezed between them.
  const wide: Partial<Record<AppId, number>> = { ledger: 0.7, resume: 0.62, build: 0.66, arcade: 0.8, settings: 0.5 }
  const frac = wide[appId]
  if (frac) {
    const h = clamp(Math.min(meta.defaultSize.h, workH * 0.94), 280, workH)
    if (stageLeft === 0) {
      // Tablets and unfolded foldables (720-959px): use nearly the whole width.
      return { x: pad, y: pad, w: Math.round(Math.max(360, workW)), h: Math.round(h) }
    }
    // Laptops and landscape iPads: wide, centred on the screen.
    const w = Math.max(360, Math.min(meta.defaultSize.w, (vw - pad * 2) * frac))
    return { x: Math.round((vw - w) / 2 - stageLeft), y: pad, w: Math.round(w), h: Math.round(h) }
  }

  const preset = slots[appId]
  if (preset) {
    const w = clamp(preset.w, 360, workW)
    const h = clamp(preset.h, 280, workH)
    return {
      x: clamp(preset.x, pad, Math.max(pad, stageW - w - pad)),
      y: clamp(preset.y, 8, Math.max(8, stageH - h - 8)),
      w,
      h,
    }
  }

  const offset = (index % 5) * 28
  const w = Math.min(meta.defaultSize.w, cascadeW)
  const h = Math.min(meta.defaultSize.h, workH - 16)
  return {
    x: clamp(baseX + 24 + offset, pad, Math.max(pad, stageW - w - pad)),
    y: clamp(baseY + 24 + offset, 8, Math.max(8, stageH - h - 8)),
    w,
    h,
  }
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'BOOTED':
      return { ...state, booted: true }
    case 'TICK':
      return { ...state, time: action.time }
    case 'OPEN': {
      const existing = state.windows.find(
        (w) => w.appId === action.appId && !w.minimized,
      )
      if (existing) {
        return {
          ...state,
          topZ: state.topZ + 1,
          windows: state.windows.map((w) =>
            w.instanceId === existing.instanceId
              ? { ...w, z: state.topZ + 1, minimized: false }
              : w,
          ),
        }
      }
      const minimized = state.windows.find(
        (w) => w.appId === action.appId && w.minimized,
      )
      if (minimized) {
        return {
          ...state,
          topZ: state.topZ + 1,
          windows: state.windows.map((w) =>
            w.instanceId === minimized.instanceId
              ? { ...w, minimized: false, z: state.topZ + 1 }
              : w,
          ),
        }
      }
      const z = state.topZ + 1
      const geo = placeWindow(action.appId, state.windows.length)
      const next: OsWindow = {
        instanceId: `${action.appId}-${Date.now()}`,
        appId: action.appId,
        z,
        minimized: false,
        ...geo,
      }
      return { ...state, topZ: z, windows: [...state.windows, next] }
    }
    case 'FOCUS': {
      const z = state.topZ + 1
      return {
        ...state,
        topZ: z,
        windows: state.windows.map((w) =>
          w.instanceId === action.instanceId ? { ...w, z, minimized: false } : w,
        ),
      }
    }
    case 'CLOSE':
      return {
        ...state,
        windows: state.windows.filter((w) => w.instanceId !== action.instanceId),
      }
    case 'MINIMIZE':
      return {
        ...state,
        windows: state.windows.map((w) =>
          w.instanceId === action.instanceId ? { ...w, minimized: true } : w,
        ),
      }
    case 'RESTORE': {
      const z = state.topZ + 1
      return {
        ...state,
        topZ: z,
        windows: state.windows.map((w) =>
          w.instanceId === action.instanceId
            ? { ...w, minimized: false, z }
            : w,
        ),
      }
    }
    case 'MOVE':
      return {
        ...state,
        windows: state.windows.map((w) =>
          w.instanceId === action.instanceId
            ? { ...w, x: action.x, y: action.y }
            : w,
        ),
      }
    case 'RESIZE':
      return {
        ...state,
        windows: state.windows.map((w) =>
          w.instanceId === action.instanceId
            ? {
                ...w,
                w: clamp(action.w, 300, 960),
                h: clamp(action.h, 240, 860),
              }
            : w,
        ),
      }
    default:
      return state
  }
}

type OsApi = {
  booted: boolean
  windows: OsWindow[]
  time: string
  finishBoot: () => void
  openApp: (appId: AppId) => void
  focus: (instanceId: string) => void
  close: (instanceId: string) => void
  minimize: (instanceId: string) => void
  restore: (instanceId: string) => void
  move: (instanceId: string, x: number, y: number) => void
  resize: (instanceId: string, w: number, h: number) => void
  setTime: (time: string) => void
}

const OsContext = createContext<OsApi | null>(null)

export function OsProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, {
    booted: false,
    windows: [],
    topZ: 10,
    time: '',
  })

  const finishBoot = useCallback(() => dispatch({ type: 'BOOTED' }), [])
  const openApp = useCallback(
    (appId: AppId) => dispatch({ type: 'OPEN', appId }),
    [],
  )
  const focus = useCallback(
    (instanceId: string) => dispatch({ type: 'FOCUS', instanceId }),
    [],
  )
  const close = useCallback(
    (instanceId: string) => dispatch({ type: 'CLOSE', instanceId }),
    [],
  )
  const minimize = useCallback(
    (instanceId: string) => dispatch({ type: 'MINIMIZE', instanceId }),
    [],
  )
  const restore = useCallback(
    (instanceId: string) => dispatch({ type: 'RESTORE', instanceId }),
    [],
  )
  const move = useCallback(
    (instanceId: string, x: number, y: number) =>
      dispatch({ type: 'MOVE', instanceId, x, y }),
    [],
  )
  const resize = useCallback(
    (instanceId: string, w: number, h: number) =>
      dispatch({ type: 'RESIZE', instanceId, w, h }),
    [],
  )
  const setTime = useCallback(
    (time: string) => dispatch({ type: 'TICK', time }),
    [],
  )

  const api = useMemo<OsApi>(
    () => ({
      booted: state.booted,
      windows: state.windows,
      time: state.time,
      finishBoot,
      openApp,
      focus,
      close,
      minimize,
      restore,
      move,
      resize,
      setTime,
    }),
    [
      state.booted,
      state.windows,
      state.time,
      finishBoot,
      openApp,
      focus,
      close,
      minimize,
      restore,
      move,
      resize,
      setTime,
    ],
  )

  return <OsContext.Provider value={api}>{children}</OsContext.Provider>
}

export function useOs() {
  const ctx = useContext(OsContext)
  if (!ctx) throw new Error('useOs outside provider')
  return ctx
}
