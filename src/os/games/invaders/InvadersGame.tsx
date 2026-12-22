import { useCallback, useEffect, useRef, useState } from 'react'
import { GameShell } from '../GameShell'
import { PADS } from '../pads'
import { formatScore, getHighScore } from '../scores'
import { sfx, unlockAudio } from '../sfx'

const W = 720
const H = 520
const PLAYER_Y = H - 52
const PLAYER_W = 44
const PLAYER_H = 16
const ALIEN_COLS = 11
const ALIEN_ROWS = 5
const ALIEN_W = 34
const ALIEN_H = 26
const ALIEN_GAP_X = 14
const ALIEN_GAP_Y = 12
const ALIEN_START_X = 64
const ALIEN_START_Y = 78
const BULLET_W = 3
const BULLET_H = 10
const SHIELD_CELL = 4
const SHIELD_COLS = 14
const SHIELD_ROWS = 8

type Star = { x: number; y: number; z: number; tw: number }

type Shield = { x: number; y: number; cells: boolean[][] }

type Bullet = { x: number; y: number; vy: number; player: boolean }

type Ufo = { x: number; dir: 1 | -1; points: number }

type Particle = { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number }

type Snap = {
  playerX: number
  lives: number
  score: number
  level: number
  over: boolean
  paused: boolean
  muted: boolean
  won: boolean
  keys: { left: boolean; right: boolean; shoot: boolean }
  aliens: boolean[][]
  alienX: number
  alienY: number
  alienDir: 1 | -1
  alienStepAcc: number
  alienStepMs: number
  alienFrame: 0 | 1
  alienBombAcc: number
  alienBombMs: number
  playerBullet: Bullet | null
  alienBullets: Bullet[]
  shields: Shield[]
  ufo: Ufo | null
  ufoTimer: number
  ufoNextMs: number
  shotCount: number
  invulnUntil: number
  particles: Particle[]
  stars: Star[]
  now: number
}

const ALIEN_POINTS = [30, 20, 20, 10, 10]
const ALIEN_HUES = [320, 180, 160, 95, 55]

function shieldPattern(): boolean[][] {
  const g = Array.from({ length: SHIELD_ROWS }, () => Array(SHIELD_COLS).fill(false))
  const fill = (r: number, c0: number, c1: number) => {
    for (let c = c0; c <= c1; c++) g[r][c] = true
  }
  fill(0, 5, 8)
  fill(1, 3, 10)
  fill(2, 2, 11)
  fill(3, 1, 12)
  fill(4, 0, 13)
  fill(5, 0, 13)
  fill(6, 1, 12)
  fill(7, 3, 10)
  return g
}

function buildShields(): Shield[] {
  const sw = SHIELD_COLS * SHIELD_CELL
  const gap = (W - 4 * sw) / 5
  const y = H - 130
  return [0, 1, 2, 3].map((i) => ({
    x: gap + i * (sw + gap),
    y,
    cells: shieldPattern().map((row) => [...row]),
  }))
}

function buildStars(): Star[] {
  const stars: Star[] = []
  for (let i = 0; i < 90; i++) {
    stars.push({
      x: Math.random() * W,
      y: Math.random() * H,
      z: 0.3 + Math.random() * 0.7,
      tw: Math.random() * Math.PI * 2,
    })
  }
  return stars
}

function alienStepInterval(level: number, alive: number): number {
  const base = Math.max(180, 720 - level * 45)
  const total = ALIEN_COLS * ALIEN_ROWS
  const factor = 1 - (total - alive) / total * 0.65
  return base * factor
}

function ufoPoints(shotCount: number): number {
  const table = [50, 100, 150, 300]
  return table[(Math.floor(shotCount / 14) + Math.floor(Math.random() * 2)) % table.length]
}

function createSnap(level = 1): Snap {
  const aliens = Array.from({ length: ALIEN_ROWS }, () => Array(ALIEN_COLS).fill(true))
  return {
    playerX: (W - PLAYER_W) / 2,
    lives: 3,
    score: 0,
    level,
    over: false,
    paused: false,
    muted: false,
    won: false,
    keys: { left: false, right: false, shoot: false },
    aliens,
    alienX: ALIEN_START_X,
    alienY: ALIEN_START_Y,
    alienDir: 1,
    alienStepAcc: 0,
    alienStepMs: alienStepInterval(level, ALIEN_COLS * ALIEN_ROWS),
    alienFrame: 0,
    alienBombAcc: 0,
    alienBombMs: 1400 - level * 80,
    playerBullet: null,
    alienBullets: [],
    shields: buildShields(),
    ufo: null,
    ufoTimer: 0,
    ufoNextMs: 9000 + Math.random() * 12000,
    shotCount: 0,
    invulnUntil: 0,
    particles: [],
    stars: buildStars(),
    now: 0,
  }
}

function alienAliveCount(aliens: boolean[][]): number {
  let n = 0
  for (const row of aliens) for (const a of row) if (a) n++
  return n
}

function gridW(): number {
  return ALIEN_COLS * ALIEN_W + (ALIEN_COLS - 1) * ALIEN_GAP_X
}

function alienPos(s: Snap, row: number, col: number): { x: number; y: number } {
  return {
    x: s.alienX + col * (ALIEN_W + ALIEN_GAP_X),
    y: s.alienY + row * (ALIEN_H + ALIEN_GAP_Y),
  }
}

function spawnBurst(s: Snap, x: number, y: number, color: string, n = 12) {
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n + Math.random() * 0.4
    const spd = 1.2 + Math.random() * 2.8
    s.particles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      life: 18 + Math.random() * 14,
      color,
      size: 2 + Math.random() * 2,
    })
  }
}

function erodeShield(shield: Shield, bx: number, by: number) {
  const cx = Math.floor((bx - shield.x) / SHIELD_CELL)
  const cy = Math.floor((by - shield.y) / SHIELD_CELL)
  for (let r = cy - 1; r <= cy + 1; r++) {
    for (let c = cx - 1; c <= cx + 1; c++) {
      if (r >= 0 && r < SHIELD_ROWS && c >= 0 && c < SHIELD_COLS) {
        if (Math.random() < 0.85) shield.cells[r][c] = false
      }
    }
  }
}

function hitShield(shields: Shield[], x: number, y: number): boolean {
  for (const sh of shields) {
    const c = Math.floor((x - sh.x) / SHIELD_CELL)
    const r = Math.floor((y - sh.y) / SHIELD_CELL)
    if (r >= 0 && r < SHIELD_ROWS && c >= 0 && c < SHIELD_COLS && sh.cells[r][c]) {
      erodeShield(sh, x, y)
      return true
    }
  }
  return false
}

function bottomAlienInColumn(s: Snap, col: number): number {
  for (let row = ALIEN_ROWS - 1; row >= 0; row--) {
    if (s.aliens[row][col]) return row
  }
  return -1
}

function aliensReachedBottom(s: Snap): boolean {
  for (let row = 0; row < ALIEN_ROWS; row++) {
    for (let col = 0; col < ALIEN_COLS; col++) {
      if (!s.aliens[row][col]) continue
      const { y } = alienPos(s, row, col)
      if (y + ALIEN_H >= PLAYER_Y - 8) return true
    }
  }
  return false
}

export function InvadersGame({ onBack }: { onBack: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const state = useRef<Snap>(createSnap())
  const shootCooldown = useRef(0)
  const [, bump] = useState(0)
  const refresh = useCallback(() => bump((n) => n + 1), [])
  const [hi, setHi] = useState(() => getHighScore('invaders'))

  const beep = useCallback((fn: () => void) => {
    if (!state.current.muted) fn()
  }, [])

  const restart = useCallback(() => {
    state.current = createSnap(1)
    shootCooldown.current = 0
    refresh()
  }, [refresh])

  const togglePause = useCallback(() => {
    const s = state.current
    if (s.over) return
    s.paused = !s.paused
    beep(sfx.pause)
    refresh()
  }, [beep, refresh])

  const loseLife = useCallback(() => {
    const s = state.current
    s.lives -= 1
    s.playerBullet = null
    s.alienBullets = []
    beep(sfx.die)
    if (s.lives <= 0) {
      s.over = true
      setHi((h) => Math.max(h, s.score))
    } else {
      s.playerX = (W - PLAYER_W) / 2
      s.invulnUntil = s.now + 2200
    }
    refresh()
  }, [beep, refresh])

  const nextLevel = useCallback(() => {
    const s = state.current
    beep(sfx.level)
    const keep = { score: s.score, lives: s.lives, muted: s.muted, stars: s.stars }
    const next = createSnap(s.level + 1)
    next.score = keep.score + 500
    next.lives = keep.lives
    next.muted = keep.muted
    next.stars = keep.stars
    state.current = next
    shootCooldown.current = 0
    refresh()
  }, [beep, refresh])

  const tryShoot = useCallback(() => {
    const s = state.current
    if (s.paused || s.over || s.playerBullet) return
    if (s.now < shootCooldown.current) return
    s.playerBullet = {
      x: s.playerX + PLAYER_W / 2 - BULLET_W / 2,
      y: PLAYER_Y - BULLET_H,
      vy: -7.5,
      player: true,
    }
    s.shotCount += 1
    shootCooldown.current = s.now + 420
    beep(sfx.shoot)
  }, [beep])

  const killAlien = useCallback(
    (s: Snap, row: number, col: number) => {
      s.aliens[row][col] = false
      const pts = ALIEN_POINTS[row] * (1 + Math.floor(s.level / 3))
      s.score += pts
      const { x, y } = alienPos(s, row, col)
      spawnBurst(s, x + ALIEN_W / 2, y + ALIEN_H / 2, `hsl(${ALIEN_HUES[row]} 85% 62%)`)
      beep(sfx.boom)
      const alive = alienAliveCount(s.aliens)
      s.alienStepMs = alienStepInterval(s.level, alive)
      if (alive === 0) nextLevel()
    },
    [beep, nextLevel],
  )

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      unlockAudio()
      const s = state.current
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
      if (e.key === ' ') {
        e.preventDefault()
        tryShoot()
      }
    }
    function onKeyUp(e: KeyboardEvent) {
      const s = state.current
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') s.keys.left = false
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') s.keys.right = false
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [restart, togglePause, tryShoot])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    function onDown() {
      unlockAudio()
      tryShoot()
    }
    canvas.addEventListener('pointerdown', onDown)
    return () => canvas.removeEventListener('pointerdown', onDown)
  }, [tryShoot])

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(32, now - last)
      last = now
      const s = state.current
      s.now = now

      if (!s.over && !s.paused) {
        const speed = 5.4 + s.level * 0.15
        if (s.keys.left) s.playerX -= speed * (dt / 16)
        if (s.keys.right) s.playerX += speed * (dt / 16)
        s.playerX = Math.max(8, Math.min(W - PLAYER_W - 8, s.playerX))

        // alien march
        s.alienStepAcc += dt
        while (s.alienStepAcc >= s.alienStepMs) {
          s.alienStepAcc -= s.alienStepMs
          s.alienFrame = s.alienFrame === 0 ? 1 : 0
          const nextX = s.alienX + s.alienDir * 8
          const rightEdge = nextX + gridW()
          const leftEdge = nextX
          if (leftEdge <= 16 || rightEdge >= W - 16) {
            s.alienDir = (s.alienDir * -1) as 1 | -1
            s.alienY += 14
            beep(sfx.click)
          } else {
            s.alienX = nextX
            beep(sfx.click)
          }
        }

        if (aliensReachedBottom(s)) {
          s.over = true
          beep(sfx.die)
          setHi((h) => Math.max(h, s.score))
        }

        // alien bombs
        s.alienBombAcc += dt
        if (s.alienBombAcc >= s.alienBombMs && s.alienBullets.length < 3) {
          s.alienBombAcc = 0
          const cols: number[] = []
          for (let c = 0; c < ALIEN_COLS; c++) {
            if (bottomAlienInColumn(s, c) >= 0) cols.push(c)
          }
          if (cols.length) {
            const col = cols[Math.floor(Math.random() * cols.length)]
            const row = bottomAlienInColumn(s, col)
            const { x, y } = alienPos(s, row, col)
            s.alienBullets.push({
              x: x + ALIEN_W / 2 - BULLET_W / 2,
              y: y + ALIEN_H,
              vy: 2.8 + s.level * 0.25,
              player: false,
            })
          }
        }

        // ufo spawn
        s.ufoTimer += dt
        if (!s.ufo && s.ufoTimer >= s.ufoNextMs) {
          s.ufoTimer = 0
          s.ufoNextMs = 10000 + Math.random() * 14000
          const fromLeft = Math.random() < 0.5
          s.ufo = {
            x: fromLeft ? -50 : W + 50,
            dir: fromLeft ? 1 : -1,
            points: ufoPoints(s.shotCount),
          }
        }

        // move bullets
        if (s.playerBullet) {
          s.playerBullet.y += s.playerBullet.vy * (dt / 16)
          if (s.playerBullet.y < 24) s.playerBullet = null
        }
        for (const b of s.alienBullets) b.y += b.vy * (dt / 16)
        s.alienBullets = s.alienBullets.filter((b) => b.y < H + 20)

        if (s.ufo) {
          s.ufo.x += s.ufo.dir * 2.2 * (dt / 16)
          if (s.ufo.x < -80 || s.ufo.x > W + 80) s.ufo = null
        }

        // player bullet collisions
        if (s.playerBullet) {
          const b = s.playerBullet
          let hit = false

          if (s.ufo) {
            const ux = s.ufo.x
            const uy = 38
            if (b.x + BULLET_W > ux && b.x < ux + 48 && b.y < uy + 22 && b.y + BULLET_H > uy) {
              s.score += s.ufo.points
              spawnBurst(s, ux + 24, uy + 10, '#ff6b9d', 16)
              beep(sfx.boom)
              s.ufo = null
              hit = true
            }
          }

          if (!hit) {
            for (let row = 0; row < ALIEN_ROWS && !hit; row++) {
              for (let col = 0; col < ALIEN_COLS && !hit; col++) {
                if (!s.aliens[row][col]) continue
                const { x, y } = alienPos(s, row, col)
                if (
                  b.x + BULLET_W > x + 4 &&
                  b.x < x + ALIEN_W - 4 &&
                  b.y < y + ALIEN_H &&
                  b.y + BULLET_H > y + 4
                ) {
                  killAlien(s, row, col)
                  hit = true
                }
              }
            }
          }

          if (!hit && hitShield(s.shields, b.x + BULLET_W / 2, b.y)) {
            beep(sfx.hit)
            hit = true
          }

          if (hit) s.playerBullet = null
        }

        // alien bullet collisions
        if (now >= s.invulnUntil) {
          for (const b of s.alienBullets) {
            if (
              b.x + BULLET_W > s.playerX + 4 &&
              b.x < s.playerX + PLAYER_W - 4 &&
              b.y + BULLET_H > PLAYER_Y &&
              b.y < PLAYER_Y + PLAYER_H
            ) {
              b.y = H + 50
              loseLife()
              break
            }
            if (hitShield(s.shields, b.x + BULLET_W / 2, b.y + BULLET_H)) {
              b.y = H + 50
              beep(sfx.hit)
            }
          }
        }

        for (const p of s.particles) {
          p.x += p.vx * (dt / 16)
          p.y += p.vy * (dt / 16)
          p.vy += 0.06 * (dt / 16)
          p.life -= 1
        }
        s.particles = s.particles.filter((p) => p.life > 0)
      }

      const canvas = canvasRef.current
      if (canvas) {
        const ctx = canvas.getContext('2d')
        if (ctx) {
          const bg = ctx.createLinearGradient(0, 0, 0, H)
          bg.addColorStop(0, '#0a1020')
          bg.addColorStop(0.55, '#0d1528')
          bg.addColorStop(1, '#080c14')
          ctx.fillStyle = bg
          ctx.fillRect(0, 0, W, H)

          for (const st of s.stars) {
            const tw = 0.45 + 0.55 * Math.sin(now * 0.002 + st.tw)
            ctx.globalAlpha = st.z * tw
            ctx.fillStyle = '#e8f0ff'
            ctx.fillRect(st.x, st.y, 1 + st.z, 1 + st.z * 0.5)
          }
          ctx.globalAlpha = 1

          // ufo
          if (s.ufo) {
            const ux = s.ufo.x
            const uy = 38
            ctx.save()
            ctx.shadowColor = '#ff8ec7'
            ctx.shadowBlur = 14
            ctx.fillStyle = '#ff6b9d'
            ctx.beginPath()
            ctx.ellipse(ux + 24, uy + 12, 24, 10, 0, 0, Math.PI * 2)
            ctx.fill()
            ctx.fillStyle = '#ffd166'
            ctx.fillRect(ux + 18, uy + 2, 12, 8)
            ctx.restore()
            ctx.fillStyle = 'rgba(255,255,255,0.55)'
            ctx.font = '600 10px IBM Plex Mono, monospace'
            ctx.fillText('?', ux + 21, uy + 30)
          }

          // aliens
          for (let row = 0; row < ALIEN_ROWS; row++) {
            for (let col = 0; col < ALIEN_COLS; col++) {
              if (!s.aliens[row][col]) continue
              const { x, y } = alienPos(s, row, col)
              const hue = ALIEN_HUES[row]
              ctx.save()
              ctx.shadowColor = `hsl(${hue} 90% 55%)`
              ctx.shadowBlur = 12
              ctx.fillStyle = `hsl(${hue} 82% ${48 + row * 3}%)`
              drawAlien(ctx, x, y, row, s.alienFrame)
              ctx.restore()
            }
          }

          // shields
          for (const sh of s.shields) {
            ctx.fillStyle = '#45d483'
            ctx.shadowColor = '#45d483'
            ctx.shadowBlur = 6
            for (let r = 0; r < SHIELD_ROWS; r++) {
              for (let c = 0; c < SHIELD_COLS; c++) {
                if (!sh.cells[r][c]) continue
                ctx.fillRect(sh.x + c * SHIELD_CELL, sh.y + r * SHIELD_CELL, SHIELD_CELL - 1, SHIELD_CELL - 1)
              }
            }
            ctx.shadowBlur = 0
          }

          // bullets
          for (const b of s.alienBullets) {
            ctx.fillStyle = '#ff5a5a'
            ctx.shadowColor = '#ff5a5a'
            ctx.shadowBlur = 8
            ctx.fillRect(b.x, b.y, BULLET_W, BULLET_H)
          }
          if (s.playerBullet) {
            ctx.fillStyle = '#8cf7ff'
            ctx.shadowColor = '#8cf7ff'
            ctx.shadowBlur = 10
            ctx.fillRect(s.playerBullet.x, s.playerBullet.y, BULLET_W, BULLET_H)
          }
          ctx.shadowBlur = 0

          // player
          if (now >= s.invulnUntil || Math.floor(now / 120) % 2 === 0) {
            ctx.save()
            ctx.shadowColor = '#6bc1ff'
            ctx.shadowBlur = 16
            ctx.fillStyle = '#6bc1ff'
            ctx.beginPath()
            ctx.moveTo(s.playerX + PLAYER_W / 2, PLAYER_Y)
            ctx.lineTo(s.playerX + PLAYER_W - 4, PLAYER_Y + PLAYER_H)
            ctx.lineTo(s.playerX + 4, PLAYER_Y + PLAYER_H)
            ctx.closePath()
            ctx.fill()
            ctx.fillStyle = '#3b6fd4'
            ctx.fillRect(s.playerX + PLAYER_W / 2 - 5, PLAYER_Y - 6, 10, 8)
            ctx.restore()
          }

          for (const p of s.particles) {
            ctx.globalAlpha = Math.max(0, p.life / 28)
            ctx.fillStyle = p.color
            ctx.fillRect(p.x, p.y, p.size, p.size)
          }
          ctx.globalAlpha = 1

          ctx.fillStyle = 'rgba(255,255,255,0.08)'
          ctx.fillRect(0, 0, W, 28)
          ctx.fillStyle = '#c9d4e2'
          ctx.font = '600 12px IBM Plex Mono, monospace'
          ctx.fillText(`LVL ${s.level}`, 12, 18)
          ctx.fillText(`❤ ${s.lives}`, 80, 18)
          ctx.fillText(`HOSTILES ${alienAliveCount(s.aliens)}`, 140, 18)
        }
      }

      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [beep, killAlien, loseLife, nextLevel])

  const s = state.current

  return (
    <GameShell
      pad={PADS.invaders}
      title="Space Invaders"
      gameId="invaders"
      cabinetTag="Space Invaders"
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
      overlayHint={undefined}
      extraStats={
        <>
          <span>
            <em>Level</em> {s.level}
          </span>
          <span>
            <em>Lives</em> {s.lives}
          </span>
          <span>
            <em>Invaders</em> {alienAliveCount(s.aliens)}
          </span>
        </>
      }
      controls={
        <>
          <span>← → / A D move</span>
          <span>Space shoot</span>
          <span>P / Esc pause</span>
          <span>R restart</span>
          <span>Shields erode · UFO bonus</span>
        </>
      }
    >
      <canvas ref={canvasRef} width={W} height={H} className="arcade-canvas" tabIndex={0} />
    </GameShell>
  )
}

function drawAlien(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  row: number,
  frame: 0 | 1,
) {
  const w = ALIEN_W
  void ALIEN_H
  if (row === 0) {
    ctx.fillRect(x + 10, y + 4, 14, 6)
    ctx.fillRect(x + 6, y + 10, 22, 8)
    ctx.fillRect(x + 4 + frame * 2, y + 18, 6, 6)
    ctx.fillRect(x + w - 10 - frame * 2, y + 18, 6, 6)
    ctx.fillRect(x + 8, y + 12, 4, 4)
    ctx.fillRect(x + w - 12, y + 12, 4, 4)
  } else if (row <= 2) {
    ctx.fillRect(x + 4, y + 6, w - 8, 8)
    ctx.fillRect(x + 8, y + 14, w - 16, 8)
    ctx.fillRect(x + 2 + frame * 3, y + 20, 8, 4)
    ctx.fillRect(x + w - 10 - frame * 3, y + 20, 8, 4)
    ctx.fillRect(x + 10, y + 8, 4, 4)
    ctx.fillRect(x + w - 14, y + 8, 4, 4)
  } else {
    ctx.fillRect(x + 6, y + 8, w - 12, 10)
    ctx.fillRect(x + 4, y + 18, w - 8, 6)
    ctx.fillRect(x + 2 + frame * 2, y + 22, 6, 4)
    ctx.fillRect(x + w - 8 - frame * 2, y + 22, 6, 4)
    ctx.fillRect(x + 12, y + 10, 3, 3)
    ctx.fillRect(x + w - 15, y + 10, 3, 3)
  }
}
