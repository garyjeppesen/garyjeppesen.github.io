import { useCallback, useEffect, useRef, useState } from 'react'
import { GameShell } from '../GameShell'
import { PADS } from '../pads'
import { formatScore, getHighScore } from '../scores'
import { sfx, unlockAudio } from '../sfx'

/** Neon Snake — glow trails, starfield, particles, combo food (inspired by neon snake cabinets). */
const COLS = 22
const ROWS = 16
const CELL = 28
const W = COLS * CELL
const H = ROWS * CELL

type Pt = { x: number; y: number }
type Mode = 'walls' | 'wrap'

type Food = Pt & { kind: 'normal' | 'bonus' | 'slow'; life: number; pulse: number }
type Particle = { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number }
type Star = { x: number; y: number; z: number; tw: number }
type Obstacle = Pt

type Snap = {
  snake: Pt[]
  dir: Pt
  pending: Pt[]
  food: Food
  score: number
  level: number
  eaten: number
  combo: number
  over: boolean
  paused: boolean
  mode: Mode
  tickMs: number
  acc: number
  muted: boolean
  started: boolean
  particles: Particle[]
  stars: Star[]
  obstacles: Obstacle[]
  trail: { x: number; y: number; a: number }[]
  scorePops: { x: number; y: number; text: string; life: number }[]
}

function rndEmpty(snake: Pt[], obstacles: Obstacle[]): Pt {
  for (let i = 0; i < 500; i++) {
    const p = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) }
    if (
      !snake.some((s) => s.x === p.x && s.y === p.y) &&
      !obstacles.some((o) => o.x === p.x && o.y === p.y)
    )
      return p
  }
  return { x: 0, y: 0 }
}

function spawnFood(snake: Pt[], obstacles: Obstacle[]): Food {
  const roll = Math.random()
  const kind = roll < 0.12 ? 'bonus' : roll < 0.2 ? 'slow' : 'normal'
  return {
    ...rndEmpty(snake, obstacles),
    kind,
    life: kind === 'normal' ? 9999 : 90,
    pulse: 0,
  }
}

function makeStars(): Star[] {
  return Array.from({ length: 48 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    z: 0.3 + Math.random() * 0.7,
    tw: Math.random() * Math.PI * 2,
  }))
}

function obstaclesForLevel(level: number, snake: Pt[]): Obstacle[] {
  if (level < 3) return []
  const count = Math.min(10, (level - 2) * 2)
  const obs: Obstacle[] = []
  const blocked = [...snake]
  for (let i = 0; i < count; i++) {
    const p = rndEmpty(blocked, obs)
    // keep center-ish lanes clearer
    if (p.y > 2 && p.y < ROWS - 3) {
      obs.push(p)
      blocked.push(p)
    }
  }
  return obs
}

function createSnap(mode: Mode): Snap {
  const snake = [
    { x: 7, y: 8 },
    { x: 6, y: 8 },
    { x: 5, y: 8 },
    { x: 4, y: 8 },
  ]
  const obstacles: Obstacle[] = []
  return {
    snake,
    dir: { x: 1, y: 0 },
    pending: [],
    food: spawnFood(snake, obstacles),
    score: 0,
    level: 1,
    eaten: 0,
    combo: 0,
    over: false,
    paused: false,
    mode,
    tickMs: 200,
    acc: 0,
    muted: false,
    started: false,
    particles: [],
    stars: makeStars(),
    obstacles,
    trail: [],
    scorePops: [],
  }
}

function burst(s: Snap, x: number, y: number, color: string, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n + Math.random()
    const sp = 1.5 + Math.random() * 3
    s.particles.push({
      x: x * CELL + CELL / 2,
      y: y * CELL + CELL / 2,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 18 + Math.random() * 16,
      color,
      size: 2 + Math.random() * 3,
    })
  }
}

export function SnakeGame({ onBack }: { onBack: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const state = useRef<Snap>(createSnap('walls'))
  const [, bump] = useState(0)
  const refresh = useCallback(() => bump((n) => n + 1), [])
  const [hi, setHi] = useState(() => getHighScore('snake'))
  const [mode, setMode] = useState<Mode>('walls')

  const beep = useCallback((fn: () => void) => {
    if (!state.current.muted) fn()
  }, [])

  const restart = useCallback(
    (m?: Mode) => {
      const next = m ?? state.current.mode
      state.current = createSnap(next)
      setMode(next)
      refresh()
    },
    [refresh],
  )

  const togglePause = useCallback(() => {
    const s = state.current
    if (s.over || !s.started) return
    s.paused = !s.paused
    beep(sfx.pause)
    refresh()
  }, [beep, refresh])

  const queueDir = useCallback((x: number, y: number) => {
    unlockAudio()
    const s = state.current
    if (s.over || s.paused) return
    s.started = true
    const last = s.pending[s.pending.length - 1] ?? s.dir
    if (last.x === -x && last.y === -y) return
    if (last.x === x && last.y === y) return
    if (s.pending.length < 3) s.pending.push({ x, y })
  }, [])

  const step = useCallback(() => {
    const s = state.current
    if (s.over || s.paused || !s.started) return
    if (s.pending.length) s.dir = s.pending.shift()!

    const head = s.snake[0]
    let nx = head.x + s.dir.x
    let ny = head.y + s.dir.y

    if (s.mode === 'wrap') {
      nx = (nx + COLS) % COLS
      ny = (ny + ROWS) % ROWS
    } else if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) {
      s.over = true
      burst(s, head.x, head.y, '#ff6b6b', 22)
      beep(sfx.die)
      refresh()
      return
    }

    if (s.obstacles.some((o) => o.x === nx && o.y === ny)) {
      s.over = true
      burst(s, nx, ny, '#ff8a5c', 20)
      beep(sfx.die)
      refresh()
      return
    }

    const hitSelf = s.snake.some((p, i) => i < s.snake.length - 1 && p.x === nx && p.y === ny)
    if (hitSelf) {
      s.over = true
      burst(s, nx, ny, '#ff6b6b', 22)
      beep(sfx.die)
      refresh()
      return
    }

    s.trail.push({ x: head.x * CELL + CELL / 2, y: head.y * CELL + CELL / 2, a: 1 })
    if (s.trail.length > 28) s.trail.shift()

    s.snake.unshift({ x: nx, y: ny })
    const ate = s.food.x === nx && s.food.y === ny
    if (ate) {
      const mult = 1 + Math.floor(s.combo / 3) * 0.25
      const base = s.food.kind === 'bonus' ? 50 : s.food.kind === 'slow' ? 25 : 10
      const pts = Math.floor(base * s.level * mult)
      s.score += pts
      s.combo += 1
      s.eaten += 1
      s.scorePops.push({
        x: nx * CELL + CELL / 2,
        y: ny * CELL,
        text: `+${pts}`,
        life: 40,
      })
      burst(
        s,
        nx,
        ny,
        s.food.kind === 'bonus' ? '#ffd166' : s.food.kind === 'slow' ? '#9b7bff' : '#3ecf8e',
        16,
      )
      if (s.food.kind === 'slow') s.tickMs = Math.min(230, s.tickMs + 22)

      if (s.eaten % 5 === 0) {
        s.level += 1
        s.tickMs = Math.max(70, 200 - (s.level - 1) * 8)
        s.obstacles = obstaclesForLevel(s.level, s.snake)
        beep(sfx.level)
      } else {
        beep(s.food.kind === 'bonus' ? sfx.bonus : sfx.eat)
      }
      s.food = spawnFood(s.snake, s.obstacles)
    } else {
      s.snake.pop()
      s.combo = Math.max(0, s.combo - 0.15)
    }

    if (s.food.kind !== 'normal') {
      s.food.life -= 1
      if (s.food.life <= 0) {
        s.food = spawnFood(s.snake, s.obstacles)
        s.combo = 0
      }
    }
  }, [beep, refresh])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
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
      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault()
        restart(state.current.mode === 'walls' ? 'wrap' : 'walls')
        return
      }
      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          e.preventDefault()
          queueDir(0, -1)
          break
        case 'ArrowDown':
        case 's':
        case 'S':
          e.preventDefault()
          queueDir(0, 1)
          break
        case 'ArrowLeft':
        case 'a':
        case 'A':
          e.preventDefault()
          queueDir(-1, 0)
          break
        case 'ArrowRight':
        case 'd':
        case 'D':
          e.preventDefault()
          queueDir(1, 0)
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [queueDir, restart, togglePause])

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(48, now - last)
      last = now
      const s = state.current
      if (!s.over && !s.paused && s.started) {
        s.acc += dt
        while (s.acc >= s.tickMs) {
          s.acc -= s.tickMs
          step()
        }
      }

      s.food.pulse += dt * 0.008
      for (const p of s.particles) {
        p.x += p.vx
        p.y += p.vy
        p.vy += 0.05
        p.life -= 1
      }
      s.particles = s.particles.filter((p) => p.life > 0)
      for (const t of s.trail) t.a *= 0.96
      s.trail = s.trail.filter((t) => t.a > 0.05)
      for (const p of s.scorePops) {
        p.y -= 0.6
        p.life -= 1
      }
      s.scorePops = s.scorePops.filter((p) => p.life > 0)

      const canvas = canvasRef.current
      if (canvas) {
        const ctx = canvas.getContext('2d')
        if (ctx) {
          // void + vignette
          const bg = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.7)
          bg.addColorStop(0, '#10182a')
          bg.addColorStop(1, '#05080f')
          ctx.fillStyle = bg
          ctx.fillRect(0, 0, W, H)

          for (const st of s.stars) {
            st.tw += 0.04
            const a = 0.25 + 0.55 * Math.abs(Math.sin(st.tw)) * st.z
            ctx.fillStyle = `rgba(180,210,255,${a})`
            ctx.fillRect(st.x, st.y, 1.5 * st.z, 1.5 * st.z)
          }

          // neon grid
          ctx.strokeStyle = 'rgba(46, 184, 160, 0.08)'
          ctx.lineWidth = 1
          for (let r = 0; r <= ROWS; r++) {
            ctx.beginPath()
            ctx.moveTo(0, r * CELL)
            ctx.lineTo(W, r * CELL)
            ctx.stroke()
          }
          for (let c = 0; c <= COLS; c++) {
            ctx.beginPath()
            ctx.moveTo(c * CELL, 0)
            ctx.lineTo(c * CELL, H)
            ctx.stroke()
          }

          if (s.mode === 'walls') {
            ctx.strokeStyle = 'rgba(232, 90, 42, 0.55)'
            ctx.shadowColor = '#e85a2a'
            ctx.shadowBlur = 12
            ctx.lineWidth = 3
            ctx.strokeRect(2, 2, W - 4, H - 4)
            ctx.shadowBlur = 0
            ctx.lineWidth = 1
          }

          // obstacles
          for (const o of s.obstacles) {
            ctx.fillStyle = '#2a3344'
            ctx.strokeStyle = '#6a7a8c'
            ctx.shadowColor = '#6a7a8c'
            ctx.shadowBlur = 6
            ctx.fillRect(o.x * CELL + 3, o.y * CELL + 3, CELL - 6, CELL - 6)
            ctx.strokeRect(o.x * CELL + 3, o.y * CELL + 3, CELL - 6, CELL - 6)
            ctx.shadowBlur = 0
          }

          // trail glow
          for (const t of s.trail) {
            ctx.beginPath()
            ctx.fillStyle = `rgba(46, 184, 160, ${t.a * 0.25})`
            ctx.arc(t.x, t.y, 6, 0, Math.PI * 2)
            ctx.fill()
          }

          // food
          const fx = s.food.x * CELL + CELL / 2
          const fy = s.food.y * CELL + CELL / 2
          const pulse = 1 + 0.15 * Math.sin(s.food.pulse)
          if (s.food.kind === 'bonus') {
            ctx.shadowColor = '#ffd166'
            ctx.shadowBlur = 18
            ctx.fillStyle = '#ffd166'
            ctx.beginPath()
            ctx.arc(fx, fy, 9 * pulse, 0, Math.PI * 2)
            ctx.fill()
            ctx.fillStyle = '#fff'
            ctx.font = 'bold 12px sans-serif'
            ctx.textAlign = 'center'
            ctx.fillText('★', fx, fy + 4)
            ctx.textAlign = 'start'
          } else if (s.food.kind === 'slow') {
            ctx.shadowColor = '#9b7bff'
            ctx.shadowBlur = 16
            ctx.fillStyle = '#9b7bff'
            ctx.beginPath()
            ctx.arc(fx, fy, 8 * pulse, 0, Math.PI * 2)
            ctx.fill()
            ctx.fillStyle = '#fff'
            ctx.font = '700 9px IBM Plex Mono, monospace'
            ctx.textAlign = 'center'
            ctx.fillText('S', fx, fy + 3)
            ctx.textAlign = 'start'
          } else {
            ctx.shadowColor = '#3ecf8e'
            ctx.shadowBlur = 16
            ctx.fillStyle = '#3ecf8e'
            ctx.beginPath()
            ctx.arc(fx, fy, 8 * pulse, 0, Math.PI * 2)
            ctx.fill()
            ctx.fillStyle = '#ffffff88'
            ctx.beginPath()
            ctx.arc(fx - 2, fy - 2, 2.5, 0, Math.PI * 2)
            ctx.fill()
          }
          ctx.shadowBlur = 0

          // snake body with neon
          s.snake.forEach((p, i) => {
            const t = i / Math.max(1, s.snake.length - 1)
            const cx = p.x * CELL + CELL / 2
            const cy = p.y * CELL + CELL / 2
            const r = i === 0 ? CELL * 0.42 : CELL * (0.38 - t * 0.08)
            ctx.shadowColor = i === 0 ? '#7cf0c0' : '#2eb8a0'
            ctx.shadowBlur = i === 0 ? 18 : 10
            const g = ctx.createRadialGradient(cx - 3, cy - 3, 2, cx, cy, r)
            if (i === 0) {
              g.addColorStop(0, '#d8fff0')
              g.addColorStop(0.45, '#5ee0b0')
              g.addColorStop(1, '#0d6b52')
            } else {
              g.addColorStop(0, `rgba(94, 224, 176, ${1 - t * 0.35})`)
              g.addColorStop(1, `rgba(10, 70, 55, ${1 - t * 0.2})`)
            }
            ctx.fillStyle = g
            ctx.beginPath()
            ctx.arc(cx, cy, r, 0, Math.PI * 2)
            ctx.fill()
            ctx.shadowBlur = 0
            if (i === 0) {
              ctx.fillStyle = '#05080f'
              const ex = s.dir.x * 5
              const ey = s.dir.y * 5
              ctx.beginPath()
              ctx.arc(cx - 4 + ex, cy - 3 + ey, 2.2, 0, Math.PI * 2)
              ctx.arc(cx + 4 + ex, cy - 3 + ey, 2.2, 0, Math.PI * 2)
              ctx.fill()
              ctx.fillStyle = '#fff'
              ctx.beginPath()
              ctx.arc(cx - 3.5 + ex, cy - 3.5 + ey, 0.8, 0, Math.PI * 2)
              ctx.arc(cx + 4.5 + ex, cy - 3.5 + ey, 0.8, 0, Math.PI * 2)
              ctx.fill()
            }
          })

          for (const p of s.particles) {
            ctx.globalAlpha = Math.max(0, p.life / 28)
            ctx.fillStyle = p.color
            ctx.shadowColor = p.color
            ctx.shadowBlur = 8
            ctx.fillRect(p.x, p.y, p.size, p.size)
          }
          ctx.globalAlpha = 1
          ctx.shadowBlur = 0

          for (const p of s.scorePops) {
            ctx.globalAlpha = Math.max(0, p.life / 40)
            ctx.fillStyle = '#ffd166'
            ctx.font = '700 13px Barlow, sans-serif'
            ctx.textAlign = 'center'
            ctx.fillText(p.text, p.x, p.y)
            ctx.textAlign = 'start'
          }
          ctx.globalAlpha = 1

          ctx.fillStyle = 'rgba(232,238,244,0.1)'
          ctx.font = '600 10px IBM Plex Mono, monospace'
          ctx.fillText('JeppOS Arcade · Neon Serpent', 10, H - 10)

          if (!s.started && !s.over) {
            ctx.fillStyle = 'rgba(5,8,15,0.55)'
            ctx.fillRect(0, 0, W, H)
            ctx.fillStyle = '#e8eef4'
            ctx.font = '650 20px Barlow, sans-serif'
            ctx.textAlign = 'center'
            ctx.shadowColor = '#2eb8a0'
            ctx.shadowBlur = 16
            ctx.fillText('Press an arrow key to start', W / 2, H / 2)
            ctx.shadowBlur = 0
            ctx.font = '12px IBM Plex Mono, monospace'
            ctx.fillStyle = 'rgba(232,238,244,0.55)'
            ctx.fillText('Neon Serpent · JeppOS Arcade', W / 2, H / 2 + 28)
            ctx.textAlign = 'start'
          }
        }
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [step])

  const s = state.current

  return (
    <GameShell
      pad={PADS.snake}
      title="Neon Serpent"
      gameId="snake"
      cabinetTag="Snake"
      highScore={hi}
      score={s.score}
      paused={s.paused}
      over={s.over}
      muted={s.muted}
      onBack={onBack}
      onPause={togglePause}
      onRestart={() => restart()}
      onHighScoreChange={setHi}
      onToggleMute={() => {
        s.muted = !s.muted
        refresh()
      }}
      overlayTitle={s.over ? `${formatScore(s.score)} pts` : undefined}
      overlayHint={undefined}
      extraStats={
        <>
          <span>
            <em>Level</em> {s.level}
          </span>
          <span>
            <em>Length</em> {s.snake.length}
          </span>
          <span>
            <em>Combo</em> {Math.floor(s.combo)}
          </span>
          <span>
            <em>Mode</em> {mode}
          </span>
          <button
            type="button"
            className="arcade-chip btn"
            onClick={() => restart(mode === 'walls' ? 'wrap' : 'walls')}
          >
            Switch to {mode === 'walls' ? 'wrap' : 'walls'}
          </button>
        </>
      }
      controls={
        <>
          <span>Arrows / WASD</span>
          <span>M walls/wrap</span>
          <span>★ bonus · S slow-mo fruit</span>
          <span>Obstacles from Lv3</span>
          <span>P pause · R restart</span>
          <span>Built-in SFX (speaker btn)</span>
        </>
      }
    >
      <canvas ref={canvasRef} width={W} height={H} className="arcade-canvas" tabIndex={0} />
    </GameShell>
  )
}
