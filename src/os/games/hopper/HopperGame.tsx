import { useCallback, useEffect, useRef, useState } from 'react'
import { GameShell } from '../GameShell'
import { PADS } from '../pads'
import { formatScore, getHighScore } from '../scores'
import { sfx, unlockAudio } from '../sfx'

const W = 480
const H = 560
const COLS = 11
const ROWS = 13
const CELL = W / COLS
const ROW_H = H / ROWS

type Pt = { x: number; y: number }
type Entity = { x: number; w: number }
type Lane = {
  kind: 'safe' | 'road' | 'water'
  dir: 1 | -1
  speed: number
  entities: Entity[]
}

type Snap = {
  frog: Pt
  lanes: Lane[]
  score: number
  lives: number
  over: boolean
  paused: boolean
  muted: boolean
  started: boolean
  t: number
  iFrames: number
  hudTick: number
}

function wrapX(x: number, w: number): number {
  const span = COLS + w
  let n = ((x % span) + span) % span
  return n - w
}

function makeLanes(): Lane[] {
  const lanes: Lane[] = []
  for (let y = 0; y < ROWS; y++) {
    if (y === 0 || y === ROWS - 1 || y === Math.floor(ROWS / 2)) {
      lanes.push({ kind: 'safe', dir: 1, speed: 0, entities: [] })
      continue
    }

    if (y < Math.floor(ROWS / 2)) {
      // water — logs (safe platforms)
      const dir: 1 | -1 = y % 2 === 0 ? 1 : -1
      const speed = 1.4 + (Math.floor(ROWS / 2) - y) * 0.25
      const w = 2 + (y % 2)
      const count = 3
      const spacing = COLS / count
      const entities: Entity[] = []
      for (let i = 0; i < count; i++) {
        entities.push({ x: i * spacing + (y % 3) * 0.4, w })
      }
      lanes.push({ kind: 'water', dir, speed, entities })
    } else {
      // road — cars (hazards)
      const dir: 1 | -1 = y % 2 === 0 ? -1 : 1
      const speed = 1.6 + (y - Math.floor(ROWS / 2)) * 0.22
      const w = 1 + (y % 2 === 0 ? 0 : 1)
      const count = 3 + (y % 2)
      const spacing = COLS / count
      const entities: Entity[] = []
      for (let i = 0; i < count; i++) {
        entities.push({ x: i * spacing + y * 0.35, w })
      }
      lanes.push({ kind: 'road', dir, speed, entities })
    }
  }
  return lanes
}

function createSnap(): Snap {
  return {
    frog: { x: Math.floor(COLS / 2), y: ROWS - 1 },
    lanes: makeLanes(),
    score: 0,
    lives: 3,
    over: false,
    paused: false,
    muted: false,
    started: false,
    t: 0,
    iFrames: 0,
    hudTick: 0,
  }
}

function entityWorldX(e: Entity, lane: Lane, t: number): number {
  return wrapX(e.x + t * lane.speed * lane.dir, e.w)
}

/** Frog center overlaps a car (road) or misses every log (water). */
function hazardAt(lane: Lane, frogX: number, t: number): boolean {
  if (lane.kind === 'safe') return false
  const fx = frogX + 0.5
  const pad = 0.15
  const hits = lane.entities.some((e) => {
    const ex = entityWorldX(e, lane, t)
    return fx > ex + pad && fx < ex + e.w - pad
  })
  if (lane.kind === 'water') return !hits
  return hits
}

function onLog(lane: Lane, frogX: number, t: number): boolean {
  if (lane.kind !== 'water') return false
  return !hazardAt(lane, frogX, t)
}

export function HopperGame({ onBack }: { onBack: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const state = useRef(createSnap())
  const [, bump] = useState(0)
  const refresh = () => bump((n) => n + 1)
  const [hi, setHi] = useState(() => getHighScore('hopper'))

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

  const kill = useCallback(() => {
    const s = state.current
    if (s.over || s.iFrames > 0) return
    s.lives -= 1
    s.iFrames = 1.0
    beep(sfx.die)
    if (s.lives <= 0) {
      s.over = true
    } else {
      s.frog = { x: Math.floor(COLS / 2), y: ROWS - 1 }
    }
    refresh()
  }, [beep])

  const move = useCallback(
    (dx: number, dy: number) => {
      const s = state.current
      if (s.over || s.paused) return
      if (!s.started) {
        s.started = true
        unlockAudio()
      }
      const nx = Math.max(0, Math.min(COLS - 1, Math.round(s.frog.x) + dx))
      const ny = Math.max(0, Math.min(ROWS - 1, s.frog.y + dy))
      if (nx === Math.round(s.frog.x) && ny === s.frog.y && dx === 0 && dy === 0) return
      s.frog = { x: nx, y: ny }
      beep(sfx.click)

      if (ny === 0) {
        s.score += 100
        setHi((h) => Math.max(h, s.score))
        beep(sfx.level)
        s.frog = { x: Math.floor(COLS / 2), y: ROWS - 1 }
        s.lanes = makeLanes()
        s.t = 0
        refresh()
        return
      }
      if (dy < 0) {
        s.score += 10
        setHi((h) => Math.max(h, s.score))
      }
      refresh()
    },
    [beep],
  )

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.type !== 'keydown') return
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        e.preventDefault()
        togglePause()
        return
      }
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault()
        restart()
        return
      }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault()
        move(0, -1)
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault()
        move(0, 1)
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault()
        move(-1, 0)
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault()
        move(1, 0)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [move, restart, togglePause])

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    let hudAcc = 0

    function loop(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const s = state.current

      if (s.started && !s.paused && !s.over) {
        s.t += dt
        if (s.iFrames > 0) s.iFrames = Math.max(0, s.iFrames - dt)

        const lane = s.lanes[s.frog.y]
        if (s.iFrames <= 0 && lane.kind === 'water' && onLog(lane, s.frog.x, s.t)) {
          s.frog.x += lane.dir * lane.speed * dt
          if (s.frog.x < -0.35 || s.frog.x > COLS - 0.65) {
            kill()
          }
        }

        if (s.iFrames <= 0 && !s.over && hazardAt(lane, s.frog.x, s.t)) {
          kill()
        }

        hudAcc += dt
        if (hudAcc > 0.25) {
          hudAcc = 0
          s.hudTick += 1
          refresh()
        }
      }

      const canvas = canvasRef.current
      if (canvas) {
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.clearRect(0, 0, W, H)

          for (let y = 0; y < ROWS; y++) {
            const lane = s.lanes[y]
            ctx.fillStyle =
              lane.kind === 'safe' ? '#1a3d2e' : lane.kind === 'water' ? '#1a3a5c' : '#2a2a32'
            ctx.fillRect(0, y * ROW_H, W, ROW_H + 1)

            if (lane.kind === 'safe' && (y === 0 || y === ROWS - 1)) {
              ctx.fillStyle = 'rgba(62, 207, 142, 0.12)'
              for (let x = 0; x < COLS; x++) {
                if ((x + y) % 2 === 0) ctx.fillRect(x * CELL, y * ROW_H, CELL, ROW_H)
              }
            }

            for (const e of lane.entities) {
              const ex = entityWorldX(e, lane, s.t)
              const px = ex * CELL
              const py = y * ROW_H
              if (lane.kind === 'road') {
                ctx.fillStyle = '#c45c4a'
                ctx.fillRect(px + 3, py + 7, e.w * CELL - 6, ROW_H - 14)
                ctx.fillStyle = '#e8d5a3'
                ctx.fillRect(px + 6, py + 10, Math.max(4, e.w * CELL * 0.22), ROW_H - 20)
              } else if (lane.kind === 'water') {
                ctx.fillStyle = '#8b5a2b'
                ctx.fillRect(px + 2, py + 10, e.w * CELL - 4, ROW_H - 20)
                ctx.fillStyle = '#6d4420'
                ctx.fillRect(px + 2, py + ROW_H - 14, e.w * CELL - 4, 4)
              }
            }
          }

          const blink = s.iFrames > 0 && Math.floor(s.t * 12) % 2 === 0
          if (!blink) {
            ctx.fillStyle = '#3ecf8e'
            ctx.beginPath()
            ctx.arc(
              (s.frog.x + 0.5) * CELL,
              (s.frog.y + 0.5) * ROW_H,
              CELL * 0.34,
              0,
              Math.PI * 2,
            )
            ctx.fill()
            ctx.fillStyle = '#0d1f18'
            ctx.beginPath()
            ctx.arc((s.frog.x + 0.38) * CELL, (s.frog.y + 0.4) * ROW_H, 2.2, 0, Math.PI * 2)
            ctx.arc((s.frog.x + 0.62) * CELL, (s.frog.y + 0.4) * ROW_H, 2.2, 0, Math.PI * 2)
            ctx.fill()
          }

          if (!s.started) {
            ctx.fillStyle = 'rgba(232,238,244,0.8)'
            ctx.font = '15px sans-serif'
            ctx.textAlign = 'center'
            ctx.fillText('Arrow keys to hop — reach the top', W / 2, H / 2)
          }
        }
      }

      raf = requestAnimationFrame(loop)
    }

    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [kill])

  const s = state.current
  return (
    <GameShell
      pad={PADS.hopper}
      title="Hopper"
      gameId="hopper"
      cabinetTag="Hopper"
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
            <em>Row</em> {ROWS - s.frog.y}
          </span>
        </>
      }
      controls={
        <>
          <span>Arrows / WASD hop</span>
          <span>P pause</span>
          <span>R restart</span>
        </>
      }
    >
      <canvas ref={canvasRef} width={W} height={H} className="arcade-canvas" tabIndex={0} />
    </GameShell>
  )
}
