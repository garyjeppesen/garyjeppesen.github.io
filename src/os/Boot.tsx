import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { useOs } from './OsContext'

const KERNEL_LINES = [
  'jeppos                v0.9.7',
  'kernel                bring-up',
  'memory                mapped',
  'display               ok',
  'audio                 primed',
  'network               online',
  'fonts                 barlow · source sans · plex mono',
  'services              weather · ask · mail',
  'dock                  11 apps registered',
  'settings              performance prefs',
  'arcade                scores loaded',
  'photos                gallery mounted',
  'resume                ready',
  'profile               g.jeppesen',
  'focus                 board & advisory',
  'company               mymetrix.co',
  'location              parrish, fl · manatee county',
  'session               guest → desktop',
  'spotlight             ⌘K bound',
  'desktop               ready',
]

type Phase = 'void' | 'kernel' | 'identity' | 'welcome'

function scale(ms: number) {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ? ms * 0.35
    : ms
}

export function Boot({ onDone }: { onDone: () => void }) {
  const [phase, setPhase] = useState<Phase>('void')
  const [logCount, setLogCount] = useState(0)

  useEffect(() => {
    const id = window.setTimeout(() => setPhase('kernel'), scale(800))
    return () => clearTimeout(id)
  }, [])

  useEffect(() => {
    if (phase !== 'kernel') return
    let line = 0
    const iv = window.setInterval(() => {
      line += 1
      setLogCount(line)
      if (line >= KERNEL_LINES.length) {
        window.clearInterval(iv)
        window.setTimeout(() => setPhase('identity'), scale(450))
      }
    }, scale(120))
    return () => clearInterval(iv)
  }, [phase])

  useEffect(() => {
    if (phase !== 'identity') return
    const id = window.setTimeout(() => setPhase('welcome'), scale(1700))
    return () => clearTimeout(id)
  }, [phase])

  useEffect(() => {
    if (phase !== 'welcome') return
    const id = window.setTimeout(onDone, scale(1100))
    return () => clearTimeout(id)
  }, [phase, onDone])

  return (
    <div className="boot">
      <div className="boot-scan" aria-hidden />
      <div className="boot-orbit" aria-hidden />
      <button type="button" className="boot-skip" onClick={onDone}>
        Skip startup
      </button>

      <div className="boot-meta-rail">
        <span>JeppOS</span>
        <span>MyMetrix · product</span>
        <span>{phase}</span>
      </div>

      <AnimatePresence mode="wait">
        {phase === 'void' && (
          <motion.div
            key="void"
            className="boot-void"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05, filter: 'blur(8px)' }}
            transition={{ duration: 0.6 }}
          >
            <div className="boot-pulse-ring" />
            <div className="boot-pulse-ring delay" />
            <span className="boot-glyph xl">✦</span>
            <p>Initializing JeppOS</p>
          </motion.div>
        )}

        {phase === 'kernel' && (
          <motion.div
            key="kernel"
            className="boot-panel boot-kernel"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <div className="boot-panel-head">
              <span>kernel.log</span>
              <span>verbose</span>
            </div>
            <div className="boot-log">
              {KERNEL_LINES.slice(0, logCount).map((line, idx) => (
                <div key={`${idx}-${line}`} className="boot-log-line">
                  <span className="boot-log-ts">
                    0.{String(idx + 1).padStart(3, '0')}
                  </span>
                  {line}
                </div>
              ))}
              <div
                className="boot-cursor"
                ref={(el) => el?.scrollIntoView({ block: 'nearest' })}
              />
            </div>
          </motion.div>
        )}

        {phase === 'identity' && (
          <motion.div
            key="identity"
            className="boot-panel boot-identity"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
          >
            <p className="boot-kicker">Profile</p>
            <h1>Gary Jeppesen</h1>
            <p className="boot-id-roles">CFO · CTO · Builder</p>
            <div className="boot-id-grid">
              <div>
                <span>Focus</span>
                <strong>Board & advisory</strong>
              </div>
              <div>
                <span>Company</span>
                <strong>MyMetrix</strong>
              </div>
              <div>
                <span>Based in</span>
                <strong>Parrish, FL</strong>
              </div>
              <div>
                <span>Also</span>
                <strong>Still ships software</strong>
              </div>
            </div>
          </motion.div>
        )}

        {phase === 'welcome' && (
          <motion.div
            key="welcome"
            className="boot-welcome-wrap"
            initial={{ opacity: 0, filter: 'blur(10px)' }}
            animate={{ opacity: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0 }}
          >
            <p className="boot-welcome">
              {(() => {
                try {
                  const n = Number(localStorage.getItem('jeppos.visits') ?? '0')
                  // Before this session increments: any prior visit means returning.
                  return n >= 1 ? 'Welcome back.' : 'Welcome.'
                } catch {
                  return 'Welcome.'
                }
              })()}
            </p>
            <p className="boot-welcome-sub">Loading desktop…</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function BootGate() {
  const { booted, finishBoot, openApp } = useOs()

  if (booted) return null

  return (
    <Boot
      onDone={() => {
        finishBoot()
        const mobile = window.innerWidth < 720
        if (mobile) {
          // One window on phones — stacked OS chrome is too crowded.
          window.setTimeout(() => openApp('ask'), 220)
          return
        }
        window.setTimeout(() => openApp('ask'), 220)
        window.setTimeout(() => openApp('resume'), 480)
        window.setTimeout(() => openApp('links'), 780)
      }}
    />
  )
}
