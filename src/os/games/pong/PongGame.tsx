import { useCallback, useEffect, useRef, useState } from 'react'
import { GameShell } from '../GameShell'
import { PADS } from '../pads'
import { formatScore, getHighScore } from '../scores'
import { sfx, unlockAudio } from '../sfx'

const W = 640
const H = 400
const PADDLE_H = 70
const PADDLE_W = 12
const BALL = 9

type Snap = {
  py: number
  ay: number
  bx: number
  by: number
  bvx: number
  bvy: number
  score: number
  lives: number
  over: boolean
  paused: boolean
  muted: boolean
  started: boolean
  /** Ball held at center until player moves */
  waiting: boolean
  serveDir: 1 | -1
  keys: Record<string, boolean>
}

function serve(dir: 1 | -1): Pick<Snap, 'bx' | 'by' | 'bvx' | 'bvy'> {
  const angle = (Math.random() * 0.6 - 0.3) * Math.PI
  const speed = 3.2
  return {
    bx: W / 2,
    by: H / 2,
    bvx: Math.cos(angle) * speed * dir,
    bvy: Math.sin(angle) * speed,
  }
}

function holdServe(dir: 1 | -1): Pick<Snap, 'bx' | 'by' | 'bvx' | 'bvy' | 'waiting' | 'serveDir'> {
  return {
    bx: W / 2,
    by: H / 2,
    bvx: 0,
    bvy: 0,
    waiting: true,
    serveDir: dir,
  }
}

function createSnap(): Snap {
  return {
    py: H / 2 - PADDLE_H / 2,
    ay: H / 2 - PADDLE_H / 2,
    bx: W / 2,
    by: H / 2,
    bvx: 0,
    bvy: 0,
    score: 0,
    lives: 3,
    over: false,
    paused: false,
    muted: false,
    started: false,
    waiting: true,
    serveDir: Math.random() < 0.5 ? 1 : -1,
    keys: {},
  }
}

export function PongGame({ onBack }: { onBack: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const state = useRef(createSnap())
  const [, bump] = useState(0)
  const refresh = () => bump((n) => n + 1)
  const [hi, setHi] = useState(() => getHighScore('pong'))

  const beep = useCallback((fn: () => void) => {
    if (!state.current.muted) fn()
  }, [])

  const restart = useCallback(() => {
    state.current = createSnap()
    state.current.started = true
    unlockAudio()
    refresh()
  }, [])

  const togglePause = useCallback(() => {
    const s = state.current
    if (s.over) return
    s.paused = !s.paused
    refresh()
  }, [])

  const releaseServe = useCallback(() => {
    const s = state.current
    if (!s.waiting || s.over || s.paused) return
    Object.assign(s, serve(s.serveDir))
    s.waiting = false
    s.started = true
    unlockAudio()
    refresh()
  }, [])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const s = state.current

      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        if (e.type !== 'keydown') return
        e.preventDefault()
        if (!s.over) togglePause()
        return
      }
      if (e.key === 'r' || e.key === 'R') {
        if (e.type !== 'keydown') return
        e.preventDefault()
        restart()
        return
      }

      if (!['ArrowUp', 'ArrowDown', 'w', 'W', 's', 'S'].includes(e.key)) return
      e.preventDefault()
      s.keys[e.key] = e.type === 'keydown'

      if (e.type === 'keydown') {
        if (s.paused || s.over) return
        if (!s.started || s.waiting) releaseServe()
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKey)
    }
  }, [restart, togglePause, releaseServe])

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    function loop(now: number) {
      const dt = Math.min(32, now - last)
      last = now
      const s = state.current

      // Paddle can still aim while waiting to serve; ball stays put
      if (s.started && !s.paused && !s.over) {
        const speed = 0.32 * dt
        if (s.keys.ArrowUp || s.keys.w || s.keys.W) s.py -= speed
        if (s.keys.ArrowDown || s.keys.s || s.keys.S) s.py += speed
        s.py = Math.max(0, Math.min(H - PADDLE_H, s.py))
      }

      if (s.started && !s.paused && !s.over && !s.waiting) {
        // AI tracks ball with lag
        const target = s.by - PADDLE_H / 2
        s.ay += (target - s.ay) * Math.min(1, 0.012 * dt)
        s.ay = Math.max(0, Math.min(H - PADDLE_H, s.ay))

        s.bx += s.bvx * (dt / 16)
        s.by += s.bvy * (dt / 16)

        if (s.by < BALL || s.by > H - BALL) {
          s.bvy *= -1
          s.by = Math.max(BALL, Math.min(H - BALL, s.by))
          beep(sfx.click)
        }

        // player paddle (left)
        if (
          s.bx - BALL < 24 + PADDLE_W &&
          s.bx > 24 &&
          s.by > s.py &&
          s.by < s.py + PADDLE_H &&
          s.bvx < 0
        ) {
          s.bvx = Math.abs(s.bvx) * 1.05
          s.bvy += ((s.by - (s.py + PADDLE_H / 2)) / PADDLE_H) * 4
          s.bx = 24 + PADDLE_W + BALL
          beep(sfx.eat)
        }

        // AI paddle (right)
        if (
          s.bx + BALL > W - 24 - PADDLE_W &&
          s.bx < W - 24 &&
          s.by > s.ay &&
          s.by < s.ay + PADDLE_H &&
          s.bvx > 0
        ) {
          s.bvx = -Math.abs(s.bvx) * 1.05
          s.bvy += ((s.by - (s.ay + PADDLE_H / 2)) / PADDLE_H) * 4
          s.bx = W - 24 - PADDLE_W - BALL
          beep(sfx.click)
        }

        const maxV = 9
        s.bvx = Math.max(-maxV, Math.min(maxV, s.bvx))
        s.bvy = Math.max(-maxV, Math.min(maxV, s.bvy))

        if (s.bx < -20) {
          s.lives -= 1
          beep(sfx.die)
          if (s.lives <= 0) {
            s.over = true
          } else {
            Object.assign(s, holdServe(1))
          }
          refresh()
        } else if (s.bx > W + 20) {
          s.score += 1
          setHi((h) => Math.max(h, s.score))
          beep(sfx.bonus)
          Object.assign(s, holdServe(-1))
          refresh()
        }
      }

      const canvas = canvasRef.current
      if (canvas) {
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.fillStyle = '#0b1018'
          ctx.fillRect(0, 0, W, H)
          ctx.strokeStyle = 'rgba(255,255,255,0.12)'
          ctx.setLineDash([6, 10])
          ctx.beginPath()
          ctx.moveTo(W / 2, 0)
          ctx.lineTo(W / 2, H)
          ctx.stroke()
          ctx.setLineDash([])
          ctx.fillStyle = '#e8eef4'
          ctx.fillRect(24, s.py, PADDLE_W, PADDLE_H)
          ctx.fillStyle = '#3dd6c6'
          ctx.fillRect(W - 24 - PADDLE_W, s.ay, PADDLE_W, PADDLE_H)
          ctx.beginPath()
          ctx.arc(s.bx, s.by, BALL, 0, Math.PI * 2)
          ctx.fillStyle = '#ffc53d'
          ctx.fill()
          if (!s.started || s.waiting) {
            ctx.fillStyle = 'rgba(232,238,244,0.75)'
            ctx.font = '16px sans-serif'
            ctx.textAlign = 'center'
            ctx.fillText('Press ↑ / ↓ to serve', W / 2, H / 2 - 28)
          }
        }
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [beep])

  const s = state.current
  return (
    <GameShell
      pad={PADS.pong}
      title="Pong"
      gameId="pong"
      cabinetTag="Pong"
      highScore={hi}
      score={s.score}
      paused={s.paused}
      over={s.over}
      muted={s.muted}
      onBack={onBack}
      onPause={togglePause}
      onRestart={restart}
      onHighScoreChange={setHi}
      onToggleMute={() => {
        s.muted = !s.muted
        refresh()
      }}
      overlayTitle={s.over ? `${formatScore(s.score)} pts` : undefined}
      extraStats={
        <>
          <span>
            <em>Lives</em> {s.lives}
          </span>
          <span>
            <em>Best</em> {formatScore(hi)}
          </span>
        </>
      }
      controls={
        <>
          <span>↑↓ / WS move</span>
          <span>P pause</span>
          <span>R restart</span>
        </>
      }
    >
      <canvas ref={canvasRef} width={W} height={H} className="arcade-canvas" tabIndex={0} />
    </GameShell>
  )
}
