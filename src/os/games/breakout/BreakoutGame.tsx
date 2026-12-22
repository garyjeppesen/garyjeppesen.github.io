import { useCallback, useEffect, useRef, useState } from 'react'
import { GameShell } from '../GameShell'
import { PADS } from '../pads'
import { formatScore, getHighScore } from '../scores'
import { sfx, unlockAudio } from '../sfx'

const W = 720
const H = 520
const PADDLE_H = 14
const PADDLE_Y = H - 36
const BALL_R = 7

type Brick = {
  x: number
  y: number
  w: number
  h: number
  hp: number
  max: number
  alive: boolean
  hue: number
}

type Ball = { x: number; y: number; vx: number; vy: number; stuck: boolean }

type PowerKind = 'multi' | 'wide' | 'slow' | 'life' | 'laser' | 'sticky'

type Power = { x: number; y: number; kind: PowerKind; vy: number }

type Particle = { x: number; y: number; vx: number; vy: number; life: number; color: string }

type Laser = { x: number; y: number }

type Snap = {
  bricks: Brick[]
  balls: Ball[]
  paddleX: number
  paddleW: number
  baseW: number
  lives: number
  score: number
  level: number
  over: boolean
  won: boolean
  paused: boolean
  started: boolean
  powers: Power[]
  particles: Particle[]
  lasers: Laser[]
  sticky: boolean
  laserUntil: number
  slowUntil: number
  wideUntil: number
  muted: boolean
  keys: { left: boolean; right: boolean }
  now: number
}

const LEVELS: number[][][] = [
  // rows of hp (0 = empty)
  [
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  ],
  [
    [0, 2, 2, 2, 2, 2, 2, 2, 2, 0],
    [2, 3, 1, 1, 1, 1, 1, 1, 3, 2],
    [2, 1, 1, 1, 1, 1, 1, 1, 1, 2],
    [3, 2, 2, 2, 2, 2, 2, 2, 2, 3],
    [1, 1, 0, 1, 1, 1, 1, 0, 1, 1],
  ],
  [
    [3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
    [2, 0, 2, 0, 2, 0, 2, 0, 2, 0],
    [0, 2, 0, 2, 0, 2, 0, 2, 0, 2],
    [3, 2, 3, 2, 3, 2, 3, 2, 3, 2],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
  ],
  [
    [1, 2, 3, 2, 1, 1, 2, 3, 2, 1],
    [2, 3, 2, 1, 0, 0, 1, 2, 3, 2],
    [3, 2, 1, 0, 3, 3, 0, 1, 2, 3],
    [2, 1, 0, 2, 3, 3, 2, 0, 1, 2],
    [1, 0, 2, 3, 2, 2, 3, 2, 0, 1],
    [0, 2, 3, 2, 1, 1, 2, 3, 2, 0],
    [3, 3, 2, 2, 1, 1, 2, 2, 3, 3],
  ],
  [
    [3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
    [3, 2, 2, 2, 2, 2, 2, 2, 2, 3],
    [3, 2, 1, 1, 1, 1, 1, 1, 2, 3],
    [3, 2, 1, 3, 3, 3, 3, 1, 2, 3],
    [3, 2, 1, 3, 0, 0, 3, 1, 2, 3],
    [3, 2, 1, 3, 3, 3, 3, 1, 2, 3],
    [3, 2, 1, 1, 1, 1, 1, 1, 2, 3],
    [3, 2, 2, 2, 2, 2, 2, 2, 2, 3],
  ],
]

function buildBricks(level: number): Brick[] {
  const pattern = LEVELS[(level - 1) % LEVELS.length]
  const rows = pattern.length
  const cols = pattern[0].length
  const gap = 4
  const top = 48
  const bw = (W - gap * (cols + 1)) / cols
  const bh = 18
  const bricks: Brick[] = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const hp = pattern[r][c]
      if (!hp) continue
      bricks.push({
        x: gap + c * (bw + gap),
        y: top + r * (bh + gap),
        w: bw,
        h: bh,
        hp,
        max: hp,
        alive: true,
        hue: 18 + r * 28 + c * 4,
      })
    }
  }
  return bricks
}

function makeBall(paddleX: number, paddleW: number, stuck: boolean): Ball {
  return {
    x: paddleX + paddleW / 2,
    y: PADDLE_Y - BALL_R - 1,
    vx: 0,
    vy: 0,
    stuck,
  }
}

function createSnap(level = 1): Snap {
  const baseW = 110
  const paddleX = (W - baseW) / 2
  return {
    bricks: buildBricks(level),
    balls: [makeBall(paddleX, baseW, true)],
    paddleX,
    paddleW: baseW,
    baseW,
    lives: 3,
    score: 0,
    level,
    over: false,
    won: false,
    paused: false,
    started: false,
    powers: [],
    particles: [],
    lasers: [],
    sticky: false,
    laserUntil: 0,
    slowUntil: 0,
    wideUntil: 0,
    muted: false,
    keys: { left: false, right: false },
    now: 0,
  }
}

const POWER_COLORS: Record<PowerKind, string> = {
  multi: '#6bc1ff',
  wide: '#ffd166',
  slow: '#9b7bff',
  life: '#3ecf8e',
  laser: '#ff6b6b',
  sticky: '#f4a261',
}

export function BreakoutGame({ onBack }: { onBack: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const state = useRef<Snap>(createSnap())
  const [, bump] = useState(0)
  const refresh = useCallback(() => bump((n) => n + 1), [])
  const [hi, setHi] = useState(() => getHighScore('breakout'))

  const beep = useCallback((fn: () => void) => {
    if (!state.current.muted) fn()
  }, [])

  const restart = useCallback(() => {
    state.current = createSnap(1)
    refresh()
  }, [refresh])

  const togglePause = useCallback(() => {
    const s = state.current
    if (s.over || s.won) return
    s.paused = !s.paused
    beep(sfx.pause)
    refresh()
  }, [beep, refresh])

  const launch = useCallback(() => {
    const s = state.current
    s.started = true
    for (const b of s.balls) {
      if (b.stuck) {
        b.stuck = false
        const angle = (-Math.PI / 4) * (0.6 + Math.random() * 0.8)
        const speed = 4.2 + s.level * 0.15
        b.vx = Math.sin(angle) * speed * (Math.random() < 0.5 ? -1 : 1)
        b.vy = -Math.abs(Math.cos(angle) * speed)
      }
    }
  }, [])

  const bust = useCallback(
    (brick: Brick) => {
      const s = state.current
      brick.hp -= 1
      for (let i = 0; i < 8; i++) {
        s.particles.push({
          x: brick.x + brick.w / 2,
          y: brick.y + brick.h / 2,
          vx: (Math.random() - 0.5) * 4,
          vy: (Math.random() - 0.5) * 4,
          life: 20 + Math.random() * 16,
          color: `hsl(${brick.hue} 80% 60%)`,
        })
      }
      if (brick.hp <= 0) {
        brick.alive = false
        s.score += 50 * brick.max * s.level
        beep(sfx.boom)
        if (Math.random() < 0.22) {
          const kinds: PowerKind[] = ['multi', 'wide', 'slow', 'life', 'laser', 'sticky']
          s.powers.push({
            x: brick.x + brick.w / 2,
            y: brick.y + brick.h / 2,
            kind: kinds[Math.floor(Math.random() * kinds.length)],
            vy: 1.6 + Math.random(),
          })
        }
      } else {
        beep(sfx.click)
        s.score += 10 * s.level
      }
    },
    [beep],
  )

  const applyPower = useCallback(
    (kind: PowerKind) => {
      const s = state.current
      beep(sfx.power)
      switch (kind) {
        case 'multi': {
          const base = s.balls[0] ?? makeBall(s.paddleX, s.paddleW, false)
          for (let i = 0; i < 2; i++) {
            s.balls.push({
              x: base.x,
              y: base.y,
              vx: (Math.random() - 0.5) * 5,
              vy: -Math.abs(base.vy || 4),
              stuck: false,
            })
          }
          break
        }
        case 'wide':
          s.wideUntil = s.now + 12000
          s.paddleW = Math.min(200, s.baseW * 1.55)
          break
        case 'slow':
          s.slowUntil = s.now + 9000
          for (const b of s.balls) {
            b.vx *= 0.7
            b.vy *= 0.7
          }
          break
        case 'life':
          s.lives += 1
          beep(sfx.life)
          break
        case 'laser':
          s.laserUntil = s.now + 10000
          break
        case 'sticky':
          s.sticky = true
          break
      }
      refresh()
    },
    [beep, refresh],
  )

  const loseBall = useCallback(() => {
    const s = state.current
    s.lives -= 1
    beep(sfx.die)
    s.powers = []
    s.lasers = []
    s.sticky = false
    s.laserUntil = 0
    s.paddleW = s.baseW
    if (s.lives <= 0) {
      s.over = true
      setHi((h) => Math.max(h, s.score))
    } else {
      s.balls = [makeBall(s.paddleX, s.paddleW, true)]
      s.started = false
    }
    refresh()
  }, [beep, refresh])

  const nextLevel = useCallback(() => {
    const s = state.current
    if (s.level >= LEVELS.length) {
      s.won = true
      s.over = true
      setHi((h) => Math.max(h, s.score))
      beep(sfx.tetris)
      refresh()
      return
    }
    beep(sfx.level)
    const keepScore = s.score
    const keepLives = s.lives
    const keepMuted = s.muted
    const next = createSnap(s.level + 1)
    next.score = keepScore + 500
    next.lives = keepLives
    next.muted = keepMuted
    state.current = next
    refresh()
  }, [beep, refresh])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      const s = state.current

      // Pause / restart only on keydown — keyup was flashing the pause menu away
      if (e.type === 'keyup') {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') s.keys.left = false
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') s.keys.right = false
        return
      }

      unlockAudio()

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
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault()
        s.keys.left = true
      }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault()
        s.keys.right = true
      }
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        if (s.balls.some((b) => b.stuck)) launch()
        else if (s.now < s.laserUntil) {
          s.lasers.push({ x: s.paddleX + s.paddleW * 0.3, y: PADDLE_Y })
          s.lasers.push({ x: s.paddleX + s.paddleW * 0.7, y: PADDLE_Y })
          beep(sfx.click)
        }
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKey)
    }
  }, [beep, launch, restart, togglePause])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    function onMove(e: PointerEvent) {
      const s = state.current
      if (s.paused || s.over) return
      const rect = canvas!.getBoundingClientRect()
      const x = ((e.clientX - rect.left) / rect.width) * W
      s.paddleX = Math.max(0, Math.min(W - s.paddleW, x - s.paddleW / 2))
      for (const b of s.balls) {
        if (b.stuck) b.x = s.paddleX + s.paddleW / 2
      }
    }
    function onDown() {
      const s = state.current
      if (s.balls.some((b) => b.stuck)) launch()
    }
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerdown', onDown)
    return () => {
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerdown', onDown)
    }
  }, [launch])

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(32, now - last)
      last = now
      const s = state.current
      s.now = now

      if (!s.over && !s.paused) {
        const speed = 6.2
        if (s.keys.left) s.paddleX -= speed * (dt / 16)
        if (s.keys.right) s.paddleX += speed * (dt / 16)
        s.paddleX = Math.max(0, Math.min(W - s.paddleW, s.paddleX))

        if (now > s.wideUntil) s.paddleW = s.baseW

        for (const b of s.balls) {
          if (b.stuck) {
            b.x = s.paddleX + s.paddleW / 2
            b.y = PADDLE_Y - BALL_R - 1
            continue
          }
          const slow = now < s.slowUntil ? 0.75 : 1
          b.x += b.vx * slow * (dt / 16)
          b.y += b.vy * slow * (dt / 16)

          if (b.x < BALL_R) {
            b.x = BALL_R
            b.vx = Math.abs(b.vx)
          }
          if (b.x > W - BALL_R) {
            b.x = W - BALL_R
            b.vx = -Math.abs(b.vx)
          }
          if (b.y < BALL_R) {
            b.y = BALL_R
            b.vy = Math.abs(b.vy)
          }

          // paddle
          if (
            b.vy > 0 &&
            b.y + BALL_R >= PADDLE_Y &&
            b.y - BALL_R <= PADDLE_Y + PADDLE_H &&
            b.x >= s.paddleX &&
            b.x <= s.paddleX + s.paddleW
          ) {
            const hit = (b.x - s.paddleX) / s.paddleW
            const angle = (hit - 0.5) * Math.PI * 0.7
            const spd = Math.min(7.5, Math.hypot(b.vx, b.vy) * 1.02 + 0.05)
            b.vx = Math.sin(angle) * spd
            b.vy = -Math.abs(Math.cos(angle) * spd)
            b.y = PADDLE_Y - BALL_R - 1
            if (s.sticky) {
              b.stuck = true
              s.sticky = false
            }
            beep(sfx.move)
          }

          for (const brick of s.bricks) {
            if (!brick.alive) continue
            if (
              b.x + BALL_R > brick.x &&
              b.x - BALL_R < brick.x + brick.w &&
              b.y + BALL_R > brick.y &&
              b.y - BALL_R < brick.y + brick.h
            ) {
              const overlapL = b.x + BALL_R - brick.x
              const overlapR = brick.x + brick.w - (b.x - BALL_R)
              const overlapT = b.y + BALL_R - brick.y
              const overlapB = brick.y + brick.h - (b.y - BALL_R)
              const minX = Math.min(overlapL, overlapR)
              const minY = Math.min(overlapT, overlapB)
              if (minX < minY) b.vx *= -1
              else b.vy *= -1
              bust(brick)
              break
            }
          }
        }

        s.balls = s.balls.filter((b) => b.y < H + 30)
        if (s.balls.length === 0) loseBall()

        // powers
        for (const p of s.powers) p.y += p.vy * (dt / 16)
        for (const p of s.powers) {
          if (
            p.y + 8 >= PADDLE_Y &&
            p.y <= PADDLE_Y + PADDLE_H &&
            p.x >= s.paddleX &&
            p.x <= s.paddleX + s.paddleW
          ) {
            p.y = H + 50
            applyPower(p.kind)
          }
        }
        s.powers = s.powers.filter((p) => p.y < H + 20)

        // lasers
        for (const l of s.lasers) l.y -= 10 * (dt / 16)
        for (const l of s.lasers) {
          for (const brick of s.bricks) {
            if (!brick.alive) continue
            if (l.x >= brick.x && l.x <= brick.x + brick.w && l.y >= brick.y && l.y <= brick.y + brick.h) {
              bust(brick)
              l.y = -20
              break
            }
          }
        }
        s.lasers = s.lasers.filter((l) => l.y > -10)

        for (const p of s.particles) {
          p.x += p.vx
          p.y += p.vy
          p.vy += 0.12
          p.life -= 1
        }
        s.particles = s.particles.filter((p) => p.life > 0)

        if (s.bricks.every((b) => !b.alive)) nextLevel()
      }

      const canvas = canvasRef.current
      if (canvas) {
        const ctx = canvas.getContext('2d')
        if (ctx) {
          const g = ctx.createLinearGradient(0, 0, 0, H)
          g.addColorStop(0, '#121a2c')
          g.addColorStop(0.55, '#0c121c')
          g.addColorStop(1, '#080c14')
          ctx.fillStyle = g
          ctx.fillRect(0, 0, W, H)

          // star dust
          ctx.fillStyle = 'rgba(180,210,255,0.35)'
          for (let i = 0; i < 40; i++) {
            const sx = (i * 97) % W
            const sy = (i * 53) % (H * 0.55)
            ctx.fillRect(sx, sy, i % 3 === 0 ? 2 : 1, 1)
          }

          ctx.fillStyle = 'rgba(232,238,244,0.08)'
          ctx.font = '600 10px IBM Plex Mono, monospace'
          ctx.fillText('JeppOS Arcade · Brick Protocol', 10, H - 10)

          // bricks
          for (const b of s.bricks) {
            if (!b.alive) continue
            const t = b.hp / b.max
            ctx.fillStyle = `hsl(${b.hue} 75% ${35 + t * 25}%)`
            roundRect(ctx, b.x, b.y, b.w, b.h, 4)
            ctx.fill()
            ctx.fillStyle = 'rgba(255,255,255,0.18)'
            ctx.fillRect(b.x + 2, b.y + 2, b.w - 4, 3)
            if (b.max > 1) {
              ctx.fillStyle = 'rgba(0,0,0,0.35)'
              ctx.font = '700 10px IBM Plex Mono, monospace'
              ctx.fillText(String(b.hp), b.x + b.w / 2 - 3, b.y + b.h / 2 + 3)
            }
          }

          // paddle
          const pg = ctx.createLinearGradient(s.paddleX, PADDLE_Y, s.paddleX, PADDLE_Y + PADDLE_H)
          pg.addColorStop(0, now < s.laserUntil ? '#ff8a8a' : '#7eb6ff')
          pg.addColorStop(1, now < s.laserUntil ? '#c44545' : '#3b6fd4')
          ctx.fillStyle = pg
          roundRect(ctx, s.paddleX, PADDLE_Y, s.paddleW, PADDLE_H, 7)
          ctx.fill()
          if (s.sticky) {
            ctx.strokeStyle = '#f4a261'
            ctx.strokeRect(s.paddleX + 1, PADDLE_Y + 1, s.paddleW - 2, PADDLE_H - 2)
          }

          // balls
          for (const b of s.balls) {
            ctx.beginPath()
            ctx.fillStyle = '#f5f7fa'
            ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2)
            ctx.fill()
            ctx.fillStyle = '#3b6fd4'
            ctx.beginPath()
            ctx.arc(b.x - 2, b.y - 2, 2, 0, Math.PI * 2)
            ctx.fill()
          }

          for (const p of s.powers) {
            ctx.fillStyle = POWER_COLORS[p.kind]
            roundRect(ctx, p.x - 12, p.y - 7, 24, 14, 4)
            ctx.fill()
            ctx.fillStyle = '#0b1018'
            ctx.font = '700 9px IBM Plex Mono, monospace'
            ctx.fillText(p.kind[0].toUpperCase(), p.x - 4, p.y + 3)
          }

          for (const l of s.lasers) {
            ctx.strokeStyle = '#ff6b6b'
            ctx.lineWidth = 2
            ctx.beginPath()
            ctx.moveTo(l.x, l.y)
            ctx.lineTo(l.x, l.y - 14)
            ctx.stroke()
          }

          for (const p of s.particles) {
            ctx.globalAlpha = Math.max(0, p.life / 30)
            ctx.fillStyle = p.color
            ctx.fillRect(p.x, p.y, 3, 3)
            ctx.globalAlpha = 1
          }

          // HUD strip
          ctx.fillStyle = 'rgba(255,255,255,0.08)'
          ctx.fillRect(0, 0, W, 28)
          ctx.fillStyle = '#c9d4e2'
          ctx.font = '600 12px IBM Plex Mono, monospace'
          ctx.fillText(`LVL ${s.level}`, 12, 18)
          ctx.fillText(`❤ ${s.lives}`, 80, 18)
          if (now < s.laserUntil) ctx.fillText('LASER', 140, 18)
          if (now < s.slowUntil) ctx.fillText('SLOW', 200, 18)
          if (now < s.wideUntil) ctx.fillText('WIDE', 260, 18)

          if (!s.started && !s.over) {
            ctx.fillStyle = 'rgba(8,12,18,0.45)'
            ctx.fillRect(0, H / 2 - 30, W, 60)
            ctx.fillStyle = '#e8eef4'
            ctx.font = '600 16px Barlow, sans-serif'
            ctx.textAlign = 'center'
            ctx.fillText('Click / Space to launch', W / 2, H / 2 + 6)
            ctx.textAlign = 'start'
          }
        }
      }

      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [applyPower, beep, bust, loseBall, nextLevel])

  const s = state.current

  return (
    <GameShell
      pad={PADS.breakout}
      title="Breakout"
      gameId="breakout"
      cabinetTag="Breakout"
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
      overlayTitle={
        s.won ? 'You cleared all levels!' : s.over ? `${formatScore(s.score)} pts` : undefined
      }
      overlayHint={s.won ? 'All five boards cleared.' : undefined}
      extraStats={
        <>
          <span>
            <em>Level</em> {s.level}/{LEVELS.length}
          </span>
          <span>
            <em>Lives</em> {s.lives}
          </span>
          <span>
            <em>Bricks</em> {s.bricks.filter((b) => b.alive).length}
          </span>
        </>
      }
      controls={
        <>
          <span>Mouse / ← → paddle</span>
          <span>Space launch / laser</span>
          <span>P pause</span>
          <span>R restart</span>
          <span>Powerups: M multi · W wide · S slow · L life · ✦ laser · sticky</span>
        </>
      }
    >
      <canvas ref={canvasRef} width={W} height={H} className="arcade-canvas" tabIndex={0} />
    </GameShell>
  )
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}
