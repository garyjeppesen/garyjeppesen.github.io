import { useCallback, useEffect, useRef, useState } from 'react'
import { GameShell } from '../GameShell'
import { PADS } from '../pads'
import { formatScore, getHighScore } from '../scores'
import { sfx, unlockAudio } from '../sfx'

const W = 720
const H = 520
const SHIP_R = 10
const ROT_SPEED = 4.8
const THRUST = 240
const MAX_SPEED = 340
const BULLET_SPEED = 500
const BULLET_LIFE = 1.1
const MAX_BULLETS = 4
const SHOOT_CD = 0.17
const HYPER_CD = 1.4
const RESPAWN_MS = 1800
const LEVEL_PAUSE_MS = 1200

type AsteroidSize = 'large' | 'medium' | 'small'
type Pt = { x: number; y: number }

type Ship = {
  x: number
  y: number
  vx: number
  vy: number
  angle: number
  alive: boolean
  invuln: number
  thrusting: boolean
}

type Bullet = { x: number; y: number; vx: number; vy: number; life: number; player: boolean }

type Asteroid = {
  id: number
  x: number
  y: number
  vx: number
  vy: number
  angle: number
  spin: number
  size: AsteroidSize
  verts: Pt[]
  r: number
}

type Ufo = {
  x: number
  y: number
  vx: number
  vy: number
  kind: 'large' | 'small'
  shootCd: number
  wobble: number
}

type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number }

type Star = { x: number; y: number; z: number }

type Snap = {
  ship: Ship
  bullets: Bullet[]
  asteroids: Asteroid[]
  ufo: Ufo | null
  particles: Particle[]
  stars: Star[]
  score: number
  lives: number
  level: number
  over: boolean
  paused: boolean
  started: boolean
  muted: boolean
  audioReady: boolean
  keys: { left: boolean; right: boolean; thrust: boolean }
  shootCd: number
  hyperCd: number
  respawnAt: number
  levelAt: number
  wavePending: number
  ufoIn: number
  nextId: number
  thrustSfx: number
  now: number
}

const SCORE: Record<AsteroidSize, number> = { large: 20, medium: 50, small: 100 }
const UFO_SCORE = { large: 200, small: 1000 }

function rand(min: number, max: number) {
  return min + Math.random() * (max - min)
}

function wrapPos(x: number, y: number): Pt {
  let nx = x
  let ny = y
  if (nx < 0) nx += W
  if (nx >= W) nx -= W
  if (ny < 0) ny += H
  if (ny >= H) ny -= H
  return { x: nx, y: ny }
}

function dist(ax: number, ay: number, bx: number, by: number) {
  return Math.hypot(ax - bx, ay - by)
}

function makeStars(): Star[] {
  const stars: Star[] = []
  for (let i = 0; i < 90; i++) {
    stars.push({ x: Math.random() * W, y: Math.random() * H, z: rand(0.2, 1) })
  }
  return stars
}

function makeVerts(size: AsteroidSize): { verts: Pt[]; r: number } {
  const base = size === 'large' ? 38 : size === 'medium' ? 22 : 12
  const n = 8 + Math.floor(Math.random() * 4)
  const verts: Pt[] = []
  let maxR = 0
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const r = base * rand(0.72, 1.08)
    verts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r })
    maxR = Math.max(maxR, r)
  }
  return { verts, r: maxR }
}

function makeAsteroid(x: number, y: number, size: AsteroidSize, id: number, speedMul = 1): Asteroid {
  const { verts, r } = makeVerts(size)
  const angle = rand(0, Math.PI * 2)
  const base = size === 'large' ? 55 : size === 'medium' ? 75 : 105
  const spd = base * speedMul * rand(0.85, 1.15)
  return {
    id,
    x,
    y,
    vx: Math.cos(angle) * spd,
    vy: Math.sin(angle) * spd,
    angle: rand(0, Math.PI * 2),
    spin: rand(-2.2, 2.2),
    size,
    verts,
    r,
  }
}

function spawnWave(level: number, nextId: number): { asteroids: Asteroid[]; nextId: number } {
  const count = Math.min(3 + level, 12)
  const speedMul = 1 + (level - 1) * 0.08
  const asteroids: Asteroid[] = []
  let id = nextId
  const pad = 60
  for (let i = 0; i < count; i++) {
    let x = 0
    let y = 0
    for (let t = 0; t < 30; t++) {
      x = rand(pad, W - pad)
      y = rand(pad, H - pad)
      const cx = W / 2
      const cy = H / 2
      if (dist(x, y, cx, cy) > 90) break
    }
    asteroids.push(makeAsteroid(x, y, 'large', id++, speedMul))
  }
  return { asteroids, nextId: id }
}

function makeShip(): Ship {
  return {
    x: W / 2,
    y: H / 2,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    alive: true,
    invuln: 0,
    thrusting: false,
  }
}

function createSnap(level = 1): Snap {
  const wave = spawnWave(level, 1)
  return {
    ship: makeShip(),
    bullets: [],
    asteroids: wave.asteroids,
    ufo: null,
    particles: [],
    stars: makeStars(),
    score: 0,
    lives: 3,
    level,
    over: false,
    paused: false,
    started: false,
    muted: false,
    audioReady: false,
    keys: { left: false, right: false, thrust: false },
    shootCd: 0,
    hyperCd: 0,
    respawnAt: 0,
    levelAt: 0,
    wavePending: 0,
    ufoIn: rand(8, 16),
    nextId: wave.nextId,
    thrustSfx: 0,
    now: 0,
  }
}

function burst(x: number, y: number, n: number, speed: number, life: number): Particle[] {
  const out: Particle[] = []
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2)
    const v = rand(speed * 0.4, speed)
    out.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life,
      max: life,
    })
  }
  return out
}

function splitAsteroid(a: Asteroid, nextId: number): { pieces: Asteroid[]; nextId: number } {
  if (a.size === 'small') return { pieces: [], nextId }
  const next: AsteroidSize = a.size === 'large' ? 'medium' : 'small'
  const id1 = nextId
  const id2 = nextId + 1
  const spd = Math.hypot(a.vx, a.vy) * 1.08 + 20
  const base = rand(0, Math.PI * 2)
  return {
    pieces: [
      makeAsteroid(a.x, a.y, next, id1, 1),
      makeAsteroid(a.x, a.y, next, id2, 1),
    ].map((p, i) => {
      const ang = base + i * Math.PI + rand(-0.4, 0.4)
      p.vx = Math.cos(ang) * spd
      p.vy = Math.sin(ang) * spd
      return p
    }),
    nextId: nextId + 2,
  }
}

function spawnUfo(): Ufo {
  const fromLeft = Math.random() < 0.5
  const kind = Math.random() < 0.75 ? 'large' : 'small'
  const y = rand(H * 0.12, H * 0.45)
  const vx = (fromLeft ? 1 : -1) * (kind === 'large' ? rand(70, 95) : rand(110, 150))
  return {
    x: fromLeft ? -30 : W + 30,
    y,
    vx,
    vy: rand(-18, 18),
    kind,
    shootCd: rand(1.2, 2.4),
    wobble: rand(0, Math.PI * 2),
  }
}

export function AsteroidsGame({ onBack }: { onBack: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const state = useRef<Snap>(createSnap())
  const [, bump] = useState(0)
  const refresh = useCallback(() => bump((n) => n + 1), [])
  const [hi, setHi] = useState(() => getHighScore('asteroids'))

  const beep = useCallback((fn: () => void) => {
    if (!state.current.muted) fn()
  }, [])

  const ensureAudio = useCallback(() => {
    const s = state.current
    if (!s.audioReady) {
      unlockAudio()
      s.audioReady = true
    }
  }, [])

  const restart = useCallback(() => {
    state.current = createSnap()
    refresh()
  }, [refresh])

  const togglePause = useCallback(() => {
    const s = state.current
    if (s.over || !s.started) return
    s.paused = !s.paused
    beep(sfx.pause)
    refresh()
  }, [beep, refresh])

  const fire = useCallback(() => {
    const s = state.current
    if (s.over || s.paused || !s.ship.alive || s.shootCd > 0) return
    if (s.bullets.filter((b) => b.player).length >= MAX_BULLETS) return
    s.started = true
    ensureAudio()
    const { x, y, angle } = s.ship
    const bx = x + Math.cos(angle) * (SHIP_R + 4)
    const by = y + Math.sin(angle) * (SHIP_R + 4)
    s.bullets.push({
      x: bx,
      y: by,
      vx: Math.cos(angle) * BULLET_SPEED + s.ship.vx * 0.35,
      vy: Math.sin(angle) * BULLET_SPEED + s.ship.vy * 0.35,
      life: BULLET_LIFE,
      player: true,
    })
    s.shootCd = SHOOT_CD
    beep(sfx.shoot)
  }, [beep, ensureAudio])

  const hyperspace = useCallback(() => {
    const s = state.current
    if (s.over || s.paused || !s.ship.alive || s.hyperCd > 0) return
    s.started = true
    ensureAudio()
    s.hyperCd = HYPER_CD
    if (Math.random() < 0.08) {
      killShip(s, beep, setHi, refresh)
      return
    }
    s.ship.x = rand(40, W - 40)
    s.ship.y = rand(40, H - 40)
    s.ship.vx = 0
    s.ship.vy = 0
    s.ship.invuln = 2.2
    s.particles.push(...burst(s.ship.x, s.ship.y, 14, 120, 0.35))
    beep(sfx.click)
    refresh()
  }, [beep, ensureAudio, refresh])

  const nextLevel = useCallback(() => {
    const s = state.current
    s.level += 1
    s.wavePending = s.level
    s.ufo = null
    s.ufoIn = rand(6, 14)
    s.levelAt = s.now + LEVEL_PAUSE_MS
    s.ship.invuln = 2.5
    beep(sfx.level)
    refresh()
  }, [beep, refresh])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      const s = state.current
      const down = e.type === 'keydown'

      if (down && (e.key === 'p' || e.key === 'P' || e.key === 'Escape')) {
        e.preventDefault()
        togglePause()
        return
      }
      if (down && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault()
        restart()
        return
      }

      if (down) ensureAudio()

      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault()
        s.keys.left = down
        if (down) s.started = true
      }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault()
        s.keys.right = down
        if (down) s.started = true
      }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault()
        s.keys.thrust = down
        if (down) s.started = true
      }
      if (down && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault()
        fire()
      }
      if (down && (e.key === 'h' || e.key === 'H' || e.key === 'Shift')) {
        e.preventDefault()
        hyperspace()
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKey)
    }
  }, [ensureAudio, fire, hyperspace, restart, togglePause])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const unlock = () => ensureAudio()
    canvas.addEventListener('pointerdown', unlock)
    return () => canvas.removeEventListener('pointerdown', unlock)
  }, [ensureAudio])

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(32, now - last) / 1000
      last = now
      const s = state.current
      s.now = now

      if (!s.over && !s.paused && s.started && s.now >= s.levelAt) {
        tickGame(s, dt, beep, nextLevel, setHi, refresh)
      }

      const canvas = canvasRef.current
      if (canvas) {
        const ctx = canvas.getContext('2d')
        if (ctx) drawFrame(ctx, s, now)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [beep, nextLevel, refresh])

  const s = state.current

  return (
    <GameShell
      pad={PADS.asteroids}
      title="Asteroids"
      gameId="asteroids"
      cabinetTag="Asteroids"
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
            <em>Rocks</em> {s.asteroids.length}
          </span>
          {s.ufo && (
            <span>
              <em>UFO</em> inbound
            </span>
          )}
        </>
      }
      controls={
        <>
          <span>← → rotate</span>
          <span>↑ thrust</span>
          <span>Space shoot</span>
          <span>Shift hyperspace</span>
          <span>P pause</span>
          <span>R restart</span>
        </>
      }
    >
      <canvas ref={canvasRef} width={W} height={H} className="arcade-canvas" tabIndex={0} />
    </GameShell>
  )
}

function tickGame(
  s: Snap,
  dt: number,
  beep: (fn: () => void) => void,
  nextLevel: () => void,
  setHi: (n: number) => void,
  refresh: () => void,
) {
  s.shootCd = Math.max(0, s.shootCd - dt)
  s.hyperCd = Math.max(0, s.hyperCd - dt)
  if (s.ship.invuln > 0) s.ship.invuln = Math.max(0, s.ship.invuln - dt)

  if (s.wavePending > 0 && s.now >= s.levelAt) {
    const wave = spawnWave(s.wavePending, s.nextId)
    s.asteroids = wave.asteroids
    s.nextId = wave.nextId
    s.wavePending = 0
  }

  if (s.wavePending > 0) {
    updateParticles(s, dt)
    return
  }

  if (!s.ship.alive) {
    if (s.now >= s.respawnAt) {
      s.ship = makeShip()
      s.ship.invuln = 2.8
    }
    updateParticles(s, dt)
    updateBullets(s, dt)
    updateAsteroids(s, dt)
    updateUfo(s, dt, beep, refresh)
    return
  }

  const ship = s.ship
  if (s.keys.left) ship.angle -= ROT_SPEED * dt
  if (s.keys.right) ship.angle += ROT_SPEED * dt
  ship.thrusting = s.keys.thrust
  if (s.keys.thrust) {
    ship.vx += Math.cos(ship.angle) * THRUST * dt
    ship.vy += Math.sin(ship.angle) * THRUST * dt
    const spd = Math.hypot(ship.vx, ship.vy)
    if (spd > MAX_SPEED) {
      ship.vx = (ship.vx / spd) * MAX_SPEED
      ship.vy = (ship.vy / spd) * MAX_SPEED
    }
    s.thrustSfx -= dt
    if (s.thrustSfx <= 0) {
      s.thrustSfx = 0.09
      beep(sfx.thrust)
    }
  }

  ship.x += ship.vx * dt
  ship.y += ship.vy * dt
  const wrapped = wrapPos(ship.x, ship.y)
  ship.x = wrapped.x
  ship.y = wrapped.y

  updateBullets(s, dt)
  updateAsteroids(s, dt)
  updateUfo(s, dt, beep, refresh)
  updateParticles(s, dt)

  // bullet vs asteroid
  for (let bi = s.bullets.length - 1; bi >= 0; bi--) {
    const b = s.bullets[bi]
    if (!b.player) continue
    for (let ai = s.asteroids.length - 1; ai >= 0; ai--) {
      const a = s.asteroids[ai]
      if (dist(b.x, b.y, a.x, a.y) < a.r + 2) {
        s.bullets.splice(bi, 1)
        s.score += SCORE[a.size]
        s.particles.push(...burst(a.x, a.y, a.size === 'large' ? 18 : 12, 140, 0.45))
        beep(sfx.boom)
        const split = splitAsteroid(a, s.nextId)
        s.nextId = split.nextId
        s.asteroids.splice(ai, 1, ...split.pieces)
        break
      }
    }
  }

  // bullet vs ufo
  if (s.ufo) {
    for (let bi = s.bullets.length - 1; bi >= 0; bi--) {
      const b = s.bullets[bi]
      if (!b.player) continue
      const ur = s.ufo.kind === 'large' ? 16 : 10
      if (dist(b.x, b.y, s.ufo.x, s.ufo.y) < ur) {
        s.bullets.splice(bi, 1)
        s.score += UFO_SCORE[s.ufo.kind]
        s.particles.push(...burst(s.ufo.x, s.ufo.y, 20, 160, 0.5))
        beep(sfx.bonus)
        s.ufo = null
        break
      }
    }
  }

  // ship vs asteroid / ufo / enemy shots
  if (ship.alive && ship.invuln <= 0) {
    for (const a of s.asteroids) {
      if (dist(ship.x, ship.y, a.x, a.y) < a.r + SHIP_R - 2) {
        beep(sfx.hit)
        killShip(s, beep, setHi, refresh)
        break
      }
    }
    if (ship.alive && s.ufo && dist(ship.x, ship.y, s.ufo.x, s.ufo.y) < (s.ufo.kind === 'large' ? 22 : 14)) {
      beep(sfx.hit)
      killShip(s, beep, setHi, refresh)
    }
    if (ship.alive) {
      for (let bi = s.bullets.length - 1; bi >= 0; bi--) {
        const b = s.bullets[bi]
        if (b.player) continue
        if (dist(b.x, b.y, ship.x, ship.y) < SHIP_R + 2) {
          s.bullets.splice(bi, 1)
          beep(sfx.hit)
          killShip(s, beep, setHi, refresh)
          break
        }
      }
    }
  }

  if (s.asteroids.length === 0 && s.ship.alive && s.wavePending === 0) {
    nextLevel()
  }

  s.ufoIn -= dt
  if (!s.ufo && s.ufoIn <= 0 && s.level >= 2) {
    s.ufo = spawnUfo()
    s.ufoIn = rand(14, 28)
    beep(sfx.warn)
  }
}

function updateBullets(s: Snap, dt: number) {
  for (const b of s.bullets) {
    b.x += b.vx * dt
    b.y += b.vy * dt
    b.life -= dt
    const w = wrapPos(b.x, b.y)
    b.x = w.x
    b.y = w.y
  }
  s.bullets = s.bullets.filter((b) => b.life > 0)
}

function updateAsteroids(s: Snap, dt: number) {
  for (const a of s.asteroids) {
    a.x += a.vx * dt
    a.y += a.vy * dt
    a.angle += a.spin * dt
    const w = wrapPos(a.x, a.y)
    a.x = w.x
    a.y = w.y
  }
}

function updateUfo(s: Snap, dt: number, beep: (fn: () => void) => void, refresh: () => void) {
  const u = s.ufo
  if (!u) return
  u.wobble += dt * 3
  u.y += u.vy * dt + Math.sin(u.wobble) * 18 * dt
  u.x += u.vx * dt
  u.shootCd -= dt

  if (s.ship.alive && u.shootCd <= 0) {
    u.shootCd = u.kind === 'large' ? rand(1.4, 2.8) : rand(0.7, 1.5)
    const ang = Math.atan2(s.ship.y - u.y, s.ship.x - u.x) + rand(-0.25, 0.25)
    const spd = u.kind === 'large' ? 220 : 280
    s.bullets.push({
      x: u.x,
      y: u.y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      life: 2.2,
      player: false,
    })
    beep(sfx.shoot)
  }

  if (u.x < -60 || u.x > W + 60) {
    s.ufo = null
    refresh()
  }
}

function updateParticles(s: Snap, dt: number) {
  for (const p of s.particles) {
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.vx *= 0.98
    p.vy *= 0.98
    p.life -= dt
  }
  s.particles = s.particles.filter((p) => p.life > 0)
}

function killShip(
  s: Snap,
  beep: (fn: () => void) => void,
  setHi: (n: number) => void,
  refresh: () => void,
) {
  if (!s.ship.alive) return
  s.particles.push(...burst(s.ship.x, s.ship.y, 24, 180, 0.65))
  s.ship.alive = false
  s.bullets = s.bullets.filter((b) => b.life < 0.5)
  beep(sfx.die)
  s.lives -= 1
  if (s.lives <= 0) {
    s.over = true
    setHi(Math.max(getHighScore('asteroids'), s.score))
  } else {
    s.respawnAt = s.now + RESPAWN_MS
  }
  refresh()
}

function drawFrame(ctx: CanvasRenderingContext2D, s: Snap, now: number) {
  ctx.fillStyle = '#050810'
  ctx.fillRect(0, 0, W, H)

  for (const star of s.stars) {
    const tw = 0.55 + 0.45 * Math.sin(now * 0.001 * star.z + star.x)
    ctx.fillStyle = `rgba(180, 210, 255, ${0.15 + star.z * 0.55 * tw})`
    ctx.fillRect(star.x, star.y, 1 + star.z, 1 + star.z * 0.5)
  }

  ctx.save()
  ctx.shadowBlur = 10
  ctx.shadowColor = 'rgba(255,255,255,0.55)'
  ctx.strokeStyle = '#e8eef8'
  ctx.lineWidth = 1.5
  for (const a of s.asteroids) {
    ctx.save()
    ctx.translate(a.x, a.y)
    ctx.rotate(a.angle)
    ctx.beginPath()
    const v0 = a.verts[0]
    ctx.moveTo(v0.x, v0.y)
    for (let i = 1; i < a.verts.length; i++) {
      ctx.lineTo(a.verts[i].x, a.verts[i].y)
    }
    ctx.closePath()
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()

  ctx.save()
  ctx.shadowBlur = 8
  ctx.shadowColor = 'rgba(255, 120, 120, 0.7)'
  ctx.strokeStyle = '#ff8888'
  ctx.lineWidth = 1.2
  for (const b of s.bullets) {
    if (b.player) {
      ctx.shadowColor = 'rgba(120, 255, 255, 0.8)'
      ctx.strokeStyle = '#7cf0ff'
    } else {
      ctx.shadowColor = 'rgba(255, 120, 120, 0.7)'
      ctx.strokeStyle = '#ff8888'
    }
    ctx.beginPath()
    ctx.moveTo(b.x, b.y)
    ctx.lineTo(b.x - b.vx * 0.025, b.y - b.vy * 0.025)
    ctx.stroke()
  }
  ctx.restore()

  if (s.ufo) {
    ctx.save()
    ctx.shadowBlur = 12
    ctx.shadowColor = 'rgba(255, 80, 200, 0.65)'
    ctx.strokeStyle = '#ff66cc'
    ctx.lineWidth = 1.4
    const u = s.ufo
    const w = u.kind === 'large' ? 28 : 18
    ctx.beginPath()
    ctx.moveTo(u.x - w, u.y)
    ctx.lineTo(u.x - w * 0.35, u.y - 8)
    ctx.lineTo(u.x + w * 0.35, u.y - 8)
    ctx.lineTo(u.x + w, u.y)
    ctx.lineTo(u.x, u.y + 6)
    ctx.closePath()
    ctx.stroke()
    ctx.restore()
  }

  for (const p of s.particles) {
    const t = p.life / p.max
    ctx.fillStyle = `rgba(120, 240, 255, ${t * 0.9})`
    ctx.fillRect(p.x, p.y, 2, 2)
  }

  if (s.ship.alive) {
    const blink = s.ship.invuln <= 0 || Math.floor(now / 120) % 2 === 0
    if (blink) {
      const { x, y, angle, thrusting } = s.ship
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(angle)
      ctx.shadowBlur = 14
      ctx.shadowColor = 'rgba(0, 255, 255, 0.75)'
      ctx.strokeStyle = '#00e8ff'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(14, 0)
      ctx.lineTo(-10, 9)
      ctx.lineTo(-6, 0)
      ctx.lineTo(-10, -9)
      ctx.closePath()
      ctx.stroke()
      if (thrusting) {
        ctx.shadowColor = 'rgba(255, 160, 60, 0.85)'
        ctx.strokeStyle = '#ffaa44'
        ctx.beginPath()
        ctx.moveTo(-10, 0)
        ctx.lineTo(-18 - Math.random() * 6, 0)
        ctx.stroke()
      }
      ctx.restore()
    }
  }

  ctx.fillStyle = 'rgba(255,255,255,0.06)'
  ctx.fillRect(0, 0, W, 28)
  ctx.fillStyle = '#9ec4d8'
  ctx.font = '600 12px IBM Plex Mono, monospace'
  ctx.fillText(`WAVE ${s.level}`, 12, 18)
  ctx.fillText(`× ${s.lives}`, 100, 18)

  if (s.now < s.levelAt) {
    ctx.fillStyle = 'rgba(8, 12, 20, 0.55)'
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#00e8ff'
    ctx.font = '700 22px Barlow, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(`WAVE ${s.level}`, W / 2, H / 2)
    ctx.textAlign = 'start'
  } else if (!s.started && !s.over) {
    ctx.fillStyle = 'rgba(8, 12, 20, 0.45)'
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#e8eef4'
    ctx.font = '600 17px Barlow, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('Thrust to launch · Space to fire', W / 2, H / 2)
    ctx.textAlign = 'start'
  }
}
