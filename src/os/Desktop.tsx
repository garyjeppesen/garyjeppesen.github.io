import { AnimatePresence } from 'framer-motion'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { BootGate } from './Boot'
import { NeuralField } from './NeuralField'
import { useOs } from './OsContext'
import { usePrefs } from './PrefsContext'
import { Spotlight } from './Spotlight'
import { SystemRail, ToastStack } from './SystemChrome'
import { APP_COLORS, APP_ICONS } from './appIcons'
import {
  countGamesWithScores,
  isGameId,
  setArcadeLaunch,
} from './games/scores'
import { APPS, DOCK_ORDER, type AppId } from './types'
import { WeatherMenubarChip, WeatherProvider } from './Weather'
import { WindowFrame } from './WindowFrame'

export function Desktop() {
  const { booted, windows, openApp, restore, time, setTime } = useOs()
  const { prefs } = usePrefs()
  const [dateStr, setDateStr] = useState('')
  const [arcadeBadge, setArcadeBadge] = useState(() => countGamesWithScores())
  const dockRef = useRef<HTMLElement>(null)
  const [dockEdges, setDockEdges] = useState({ start: false, end: false })

  // On narrow screens the dock scrolls sideways; fade the edge that has more apps.
  const updateDockEdges = useCallback(() => {
    const el = dockRef.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    setDockEdges({ start: el.scrollLeft > 4, end: max - el.scrollLeft > 4 })
  }, [])

  useEffect(() => {
    updateDockEdges()
    window.addEventListener('resize', updateDockEdges)
    return () => window.removeEventListener('resize', updateDockEdges)
  }, [updateDockEdges, booted])

  useEffect(() => {
    function tick() {
      const now = new Date()
      setTime(
        now.toLocaleTimeString([], {
          hour: 'numeric',
          minute: '2-digit',
        }),
      )
      setDateStr(
        now.toLocaleDateString([], {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        }),
      )
    }
    tick()
    const id = window.setInterval(tick, 20_000)
    return () => clearInterval(id)
  }, [setTime])

  useEffect(() => {
    if (!booted) return
    const refresh = () => setArcadeBadge(countGamesWithScores())
    refresh()
    window.addEventListener('focus', refresh)
    const id = window.setInterval(refresh, 4000)
    return () => {
      window.removeEventListener('focus', refresh)
      clearInterval(id)
    }
  }, [booted])

  useEffect(() => {
    if (!booted) return
    const params = new URLSearchParams(window.location.search)
    const app = params.get('app') as AppId | null
    const game = params.get('game')
    if (app && app in APPS) {
      if (app === 'arcade' && isGameId(game)) {
        setArcadeLaunch(game)
      }
      openApp(app)
      params.delete('app')
      params.delete('game')
      const next = params.toString()
      const url = next ? `${window.location.pathname}?${next}` : window.location.pathname
      window.history.replaceState({}, '', url)
    }
  }, [booted, openApp])

  return (
    <WeatherProvider>
    <div className={`desktop ${booted ? 'is-live' : ''}`}>
      {prefs.neuralField && <NeuralField active={booted} />}
      <div className="desktop-glow" aria-hidden />
      <div className="desktop-glow secondary" aria-hidden />
      <div className="desktop-grid" aria-hidden />
      <div className="desktop-vignette" aria-hidden />

      <header className="menubar">
        <div className="menubar-left">
          <span className="menubar-logo">
            <span className="menubar-mark">✦</span> JeppOS
          </span>
          <span className="menubar-sep" />
          <span className="menubar-sub">Gary Jeppesen</span>
          <span className="menubar-ver">v0.9.7</span>
        </div>
        <div className="menubar-center">
          <span className="status-chip ok">
            <i /> online
          </span>
          <span className="status-chip">
            <i className="ai" /> Ask ready
          </span>
          {booted && <WeatherMenubarChip />}
        </div>
        <div className="menubar-right">
          <span className="menubar-pill menubar-kbd" title="Jump to app">
            ⌘K
          </span>
          <span className="menubar-pill">JeppOS</span>
          <span className="menubar-pill quiet">West Central FL</span>
          <div className="menubar-clock">
            <strong>{time}</strong>
            <span>{dateStr}</span>
          </div>
        </div>
      </header>

      {booted && <SystemRail />}

      <div className="desktop-stage">
        {booted && windows.length === 0 && (
          <div className="desktop-empty">
            <div className="desktop-empty-card">
              <p className="surface-kicker">Desktop</p>
              <h2>Nothing open yet</h2>
              <p>Pick something from the dock, press ⌘K, or open Ask.</p>
              <button
                type="button"
                className="os-btn primary"
                onClick={() => openApp('ask')}
              >
                Open Ask
              </button>
            </div>
          </div>
        )}

        <AnimatePresence>
          {windows.map((w) => (
            <WindowFrame key={w.instanceId} win={w} />
          ))}
        </AnimatePresence>
      </div>

      <ToastStack show={booted} />
      <Spotlight />

      <nav
        ref={dockRef}
        className={`dock ${dockEdges.start ? 'more-start' : ''} ${dockEdges.end ? 'more-end' : ''}`}
        aria-label="JeppOS applications"
        onScroll={updateDockEdges}
      >
        <div className="dock-glow" aria-hidden />
        {DOCK_ORDER.map((id) => {
          const app = APPS[id]
          const Icon = APP_ICONS[id]
          const open = windows.some((w) => w.appId === id)
          const minimized = windows.some((w) => w.appId === id && w.minimized)
          const badge = id === 'arcade' && arcadeBadge > 0 ? arcadeBadge : 0
          return (
            <button
              key={id}
              type="button"
              className={`dock-item ${open ? 'is-open' : ''} ${minimized ? 'is-min' : ''}`}
              data-app={id}
              style={{ '--app-color': APP_COLORS[id] } as CSSProperties}
              onClick={() => {
                if (minimized) {
                  const w = windows.find((x) => x.appId === id && x.minimized)
                  if (w) restore(w.instanceId)
                  else openApp(id)
                } else openApp(id)
              }}
              title={`${app.title} — ${app.subtitle}`}
              aria-label={`${app.title}: ${app.subtitle}`}
            >
              <span className="dock-icon">
                <Icon size={24} strokeWidth={1.85} aria-hidden />
                {badge > 0 && (
                  <span className="dock-badge" aria-label={`${badge} games with high scores`}>
                    {badge}
                  </span>
                )}
              </span>
              <span className="dock-label">{app.title}</span>
            </button>
          )
        })}
      </nav>

      <BootGate />
    </div>
    </WeatherProvider>
  )
}
