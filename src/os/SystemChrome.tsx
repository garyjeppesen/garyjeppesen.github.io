import { AnimatePresence, motion } from 'framer-motion'
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { formatScore, getBestHighScore } from './games/scores'
import { useOs } from './OsContext'
import { APPS } from './types'
import { WeatherCard } from './Weather'

const VISIT_KEY = 'jeppos.visits'
const FIRST_KEY = 'jeppos.firstVisit'
const SESSION_COUNTED = 'jeppos.visitCounted'
const RAIL_GAP = 10.4
const RAIL_TOP = 58
const RAIL_BOTTOM = 118
const RAIL_PAD = 12

export function getVisitCount(): number {
  try {
    const n = Number(localStorage.getItem(VISIT_KEY) ?? '0')
    return Number.isFinite(n) && n > 0 ? n : 0
  } catch {
    return 0
  }
}

export function isReturningVisitor(): boolean {
  return getVisitCount() > 1
}

function readVisitStats() {
  let visits = 1
  let returning = false
  try {
    const already = sessionStorage.getItem(SESSION_COUNTED) === '1'
    const prev = Number(localStorage.getItem(VISIT_KEY) ?? '0')
    const base = Number.isFinite(prev) ? prev : 0
    if (!already) {
      visits = base + 1
      localStorage.setItem(VISIT_KEY, String(visits))
      sessionStorage.setItem(SESSION_COUNTED, '1')
    } else {
      visits = base || 1
    }
    returning = visits > 1
    if (!localStorage.getItem(FIRST_KEY)) {
      localStorage.setItem(FIRST_KEY, new Date().toISOString())
    }
  } catch {
    /* ignore */
  }
  return { visits, returning }
}

function useVisitStats() {
  return useMemo(() => readVisitStats(), [])
}

function formatUptime(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  if (m <= 0) return `${s}s`
  if (m < 60) return `${m}m ${s.toString().padStart(2, '0')}s`
  const h = Math.floor(m / 60)
  return `${h}h ${m % 60}m`
}

function AiLoadCard({
  load,
  spark,
  openCount,
  askOpen,
  statusLine,
  cardRef,
}: {
  load: number
  spark: number[]
  openCount: number
  askOpen: boolean
  statusLine: string
  cardRef?: (el: HTMLDivElement | null) => void
}) {
  return (
    <div ref={cardRef} className="sys-card sys-card-accent mood-sys">
      <div className="sys-card-head">
        <span>AI load</span>
        <strong>{load}%</strong>
      </div>
      <div className="sys-meter">
        <div style={{ width: `${load}%` }} />
      </div>
      <div className="sys-spark" aria-hidden>
        {spark.map((v, i) => (
          <span key={i} style={{ height: `${v}%` }} />
        ))}
      </div>
      <ul className="sys-metrics">
        <li>
          <em>Windows</em>
          <span>{openCount}</span>
        </li>
        <li>
          <em>Ask</em>
          <span>{askOpen ? 'Active' : 'Idle'}</span>
        </li>
      </ul>
      <p className="sys-proc">{statusLine}</p>
    </div>
  )
}

function SessionCard({
  openApp,
  returning,
  uptime,
  visits,
  bestLabel,
  cardRef,
}: {
  openApp: (id: 'mail') => void
  returning: boolean
  uptime: number
  visits: number
  bestLabel: string
  cardRef?: (el: HTMLDivElement | null) => void
}) {
  return (
    <div ref={cardRef} className="sys-card sys-card-accent mood-sys">
      <div className="sys-card-head">
        <span>Session</span>
        <strong className="live">{returning ? 'return' : 'live'}</strong>
      </div>
      <ul className="sys-metrics session">
        <li>
          <em>Focus</em>
          <span>Board & advisory</span>
        </li>
        <li>
          <em>Name</em>
          <span>G. Jeppesen</span>
        </li>
        <li>
          <em>Location</em>
          <span>Parrish, FL</span>
        </li>
        <li>
          <em>Company</em>
          <a className="sys-link" href="https://mymetrix.co" target="_blank" rel="noopener">
            mymetrix.co ↗
          </a>
        </li>
        <li>
          <em>Uptime</em>
          <span>{formatUptime(uptime)}</span>
        </li>
        <li>
          <em>Visits</em>
          <span>{visits}</span>
        </li>
        <li>
          <em>Arcade best</em>
          <span>{bestLabel}</span>
        </li>
        <li>
          <em>Contact</em>
          <a
            className="sys-link"
            href="/contact"
            onClick={(e) => {
              e.preventDefault()
              openApp('mail')
            }}
          >
            Send a note →
          </a>
        </li>
      </ul>
    </div>
  )
}

export function SystemRail() {
  const { windows, openApp } = useOs()
  const { visits, returning } = useVisitStats()
  const [uptime, setUptime] = useState(0)
  const [best, setBest] = useState(() => getBestHighScore())
  const [aiOnRight, setAiOnRight] = useState(false)
  const [sessionOnRight, setSessionOnRight] = useState(false)

  const weatherWrapRef = useRef<HTMLDivElement | null>(null)
  const aiRef = useRef<HTMLDivElement | null>(null)
  const sessionRef = useRef<HTMLDivElement | null>(null)

  const openCount = windows.filter((w) => !w.minimized).length
  const askOpen = windows.some((w) => w.appId === 'ask' && !w.minimized)
  const load = Math.min(92, 14 + openCount * 12 + (askOpen ? 18 : 0))

  const spark = useMemo(() => {
    const base = [28, 36, 42, 38, 48, 44, 52, 40]
    return base.map((v, i) =>
      Math.min(92, Math.round(v + openCount * 4 + (askOpen && i > 4 ? 18 : 0) + i * 2)),
    )
  }, [openCount, askOpen])

  const statusLine = useMemo(() => {
    if (askOpen) return 'Ask active'
    if (openCount === 0) return 'Desktop idle'
    const titles = windows
      .filter((w) => !w.minimized)
      .slice(0, 2)
      .map((w) => APPS[w.appId].title)
    return titles.length ? `${titles.join(' · ')}${openCount > 2 ? '…' : ''}` : 'Session active'
  }, [askOpen, openCount, windows])

  const bestLabel =
    best.score > 0 ? `${best.label} ${formatScore(best.score)}` : '—'

  useEffect(() => {
    const id = window.setInterval(() => setUptime((n) => n + 1), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    const refresh = () => setBest(getBestHighScore())
    refresh()
    window.addEventListener('focus', refresh)
    const id = window.setInterval(refresh, 4000)
    return () => {
      window.removeEventListener('focus', refresh)
      clearInterval(id)
    }
  }, [])

  useLayoutEffect(() => {
    function availableHeight() {
      return Math.max(160, window.innerHeight - RAIL_TOP - RAIL_BOTTOM - RAIL_PAD)
    }

    function recompute() {
      const weatherH = weatherWrapRef.current?.offsetHeight ?? 0
      const aiH = aiRef.current?.offsetHeight ?? 0
      const sessionH = sessionRef.current?.offsetHeight ?? 0
      if (!weatherH || !aiH || !sessionH) return

      const avail = availableHeight()
      const all = weatherH + RAIL_GAP + aiH + RAIL_GAP + sessionH
      const weatherAi = weatherH + RAIL_GAP + aiH

      if (all <= avail) {
        setAiOnRight(false)
        setSessionOnRight(false)
      } else if (weatherAi <= avail) {
        setAiOnRight(false)
        setSessionOnRight(true)
      } else {
        setAiOnRight(true)
        setSessionOnRight(true)
      }
    }

    recompute()
    const ro = new ResizeObserver(() => recompute())
    if (weatherWrapRef.current) ro.observe(weatherWrapRef.current)
    if (aiRef.current) ro.observe(aiRef.current)
    if (sessionRef.current) ro.observe(sessionRef.current)
    window.addEventListener('resize', recompute)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', recompute)
    }
  }, [aiOnRight, sessionOnRight, load, statusLine, bestLabel, visits, returning])

  useEffect(() => {
    const active = aiOnRight || sessionOnRight
    document.documentElement.dataset.sysRight = active ? '1' : '0'
    return () => {
      delete document.documentElement.dataset.sysRight
    }
  }, [aiOnRight, sessionOnRight])

  const aiCard = (
    <AiLoadCard
      load={load}
      spark={spark}
      openCount={openCount}
      askOpen={askOpen}
      statusLine={statusLine}
      cardRef={(el) => {
        aiRef.current = el
      }}
    />
  )

  const sessionCard = (
    <SessionCard
      openApp={openApp}
      returning={returning}
      uptime={uptime}
      visits={visits}
      bestLabel={bestLabel}
      cardRef={(el) => {
        sessionRef.current = el
      }}
    />
  )

  const rightCards: ReactNode[] = []
  if (aiOnRight) rightCards.push(<div key="ai">{aiCard}</div>)
  if (sessionOnRight) rightCards.push(<div key="session">{sessionCard}</div>)

  return (
    <>
      <aside className="sys-rail sys-rail-left" aria-label="System telemetry">
        <div ref={weatherWrapRef} className="sys-rail-weather">
          <WeatherCard />
        </div>
        {!aiOnRight && aiCard}
        {!sessionOnRight && sessionCard}
      </aside>

      {rightCards.length > 0 && (
        <aside className="sys-rail sys-rail-right" aria-label="Session panels">
          {rightCards}
        </aside>
      )}
    </>
  )
}

export function ToastStack({ show }: { show: boolean }) {
  const [items, setItems] = useState<string[]>([])

  useEffect(() => {
    if (!show) return
    const returning = isReturningVisitor()
    const msgs = [
      returning ? 'Welcome back' : 'Desktop ready',
      'Ask is available — try “resume” or “board”',
      'Press ⌘K to jump apps',
      'Weather updated',
    ]
    const timers = msgs.map((m, i) =>
      window.setTimeout(() => {
        setItems((prev) => [...prev, m])
        window.setTimeout(() => {
          setItems((prev) => prev.filter((x) => x !== m))
        }, 4200)
      }, 600 + i * 900),
    )
    return () => timers.forEach(clearTimeout)
  }, [show])

  return (
    <div className="toast-stack" aria-live="polite">
      <AnimatePresence>
        {items.map((t) => (
          <motion.div
            key={t}
            className="toast"
            initial={{ opacity: 0, x: 24, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 16 }}
          >
            <span className="toast-dot" />
            {t}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
