import { useCallback, useEffect, useRef, useState } from 'react'
import { GameShell } from '../GameShell'
import { formatScore, getHighScore } from '../scores'
import { sfx, unlockAudio } from '../sfx'

const W = 720
const H = 520
const GROUND_Y = H - 52
const EXPLOSION_MAX_R = 56
const INTERCEPTOR_SPEED = 9.2

/** Early waves crawl; later waves ramp hard. */
function waveSpeed(wave: number): number {
  const base = 0.42 + (wave - 1) * 0.14
  const late = Math.max(0, wave - 5) * 0.15
  return Math.min(3.4, base + late)
}

/** Classic: 10 ABMs per battery, every wave. */
function waveAmmo(_wave: number): number {
  return 10
}

function waveIcbmCount(wave: number): number {
  // Classic-ish: ~12–22, with some mid-wave dips for variety
  const table = [0, 12, 14, 16, 12, 15, 14, 16, 12, 15, 18, 16, 14, 16, 18, 20, 18, 20, 22, 22]
  if (wave < table.length) return table[wave]
  return 22
}

function waveSmartCount(wave: number): number {
  if (wave < 6) return 0
  return Math.min(7, wave - 5)
}

function waveFlierCount(wave: number): number {
  if (wave < 2) return 0
  return Math.min(4, 1 + Math.floor((wave - 2) / 2))
}

function waveSpawnInterval(wave: number): number {
  return Math.max(280, 1480 - wave * 90)
}

function waveSplitChance(wave: number): number {
  if (wave < 3) return 0
  return Math.min(0.38, 0.08 + (wave - 3) * 0.04)
}

type City = { x: number; w: number; alive: boolean; hue: number }
type Battery = { x: number; ammo: number; maxAmmo: number }
type TrailPt = { x: number; y: number }

type EnemyKind = 'icbm' | 'smart'

type Enemy = {
  kind: EnemyKind
  x: number
  y: number
  tx: number
  ty: number
  vx: number
  vy: number
  trail: TrailPt[]
  /** MIRV: can still split mid-flight */
  canSplit: boolean
}

type Flier = {
  kind: 'bomber' | 'sat'
  x: number
  y: number
  vx: number
  dropsLeft: number
  dropAcc: number
  dropEvery: number
}

type Interceptor = {
  x: number
  y: number
  tx: number
  ty: number
  vx: number
  vy: number
  batteryIdx: number
}

type Explosion = {
  x: number
  y: number
  r: number
  maxR: number
  life: number
  maxLife: number
  hot: boolean
}

type Star = { x: number; y: number; r: number; tw: number; ph: number }

type Snap = {
  cities: City[]
  batteries: Battery[]
  enemies: Enemy[]
  fliers: Flier[]
  interceptors: Interceptor[]
  explosions: Explosion[]
  stars: Star[]
  score: number
  wave: number
  waveIcbm: number
  waveSmart: number
  waveFliers: number
  spawnedIcbm: number
  spawnedSmart: number
  spawnedFliers: number
  waveActive: boolean
  spawnAcc: number
  spawnInterval: number
  smartAcc: number
  flierAcc: number
  over: boolean
  paused: boolean
  started: boolean
  muted: boolean
  flash: number
  now: number
  waveClearTimer: number
  lastCityHit: number
}

function buildCities(): City[] {
  const count = 6
  const gap = 14
  const totalW = W - gap * (count + 1)
  const cw = totalW / count
  const hues = [200, 210, 195, 205, 215, 190]
  return Array.from({ length: count }, (_, i) => ({
    x: gap + i * (cw + gap),
    w: cw,
    alive: true,
    hue: hues[i],
  }))
}

function buildBatteries(): Battery[] {
  const maxAmmo = waveAmmo(1)
  return [
    { x: W * 0.18, ammo: maxAmmo, maxAmmo },
    { x: W * 0.5, ammo: maxAmmo, maxAmmo },
    { x: W * 0.82, ammo: maxAmmo, maxAmmo },
  ]
}

function buildStars(): Star[] {
  const stars: Star[] = []
  for (let i = 0; i < 90; i++) {
    stars.push({
      x: Math.random() * W,
      y: Math.random() * (GROUND_Y - 40),
      r: Math.random() * 1.4 + 0.3,
      tw: Math.random() * 0.004 + 0.001,
      ph: Math.random() * Math.PI * 2,
    })
  }
  return stars
}

function createSnap(wave = 1): Snap {
  const maxAmmo = waveAmmo(wave)
  const batteries = buildBatteries().map((b) => ({ ...b, ammo: maxAmmo, maxAmmo }))
  return {
    cities: buildCities(),
    batteries,
    enemies: [],
    fliers: [],
    interceptors: [],
    explosions: [],
    stars: buildStars(),
    score: 0,
    wave,
    waveIcbm: waveIcbmCount(wave),
    waveSmart: waveSmartCount(wave),
    waveFliers: waveFlierCount(wave),
    spawnedIcbm: 0,
    spawnedSmart: 0,
    spawnedFliers: 0,
    waveActive: false,
    spawnAcc: 0,
    spawnInterval: waveSpawnInterval(wave),
    smartAcc: 0,
    flierAcc: 800,
    over: false,
    paused: false,
    started: false,
    muted: false,
    flash: 0,
    now: 0,
    waveClearTimer: 0,
    lastCityHit: 0,
  }
}

function waveInboundBudget(s: Snap): number {
  return s.waveIcbm + s.waveSmart + s.waveFliers
}

function waveInboundSpawned(s: Snap): number {
  return s.spawnedIcbm + s.spawnedSmart + s.spawnedFliers
}

function waveFullySpawned(s: Snap): boolean {
  return (
    s.spawnedIcbm >= s.waveIcbm &&
    s.spawnedSmart >= s.waveSmart &&
    s.spawnedFliers >= s.waveFliers
  )
}

function aliveCities(s: Snap): City[] {
  return s.cities.filter((c) => c.alive)
}

function pickTarget(s: Snap): { x: number; y: number } {
  const cities = aliveCities(s)
  if (cities.length === 0) return { x: W / 2, y: GROUND_Y }
  const c = cities[Math.floor(Math.random() * cities.length)]
  return { x: c.x + c.w / 2, y: GROUND_Y - 6 }
}

function spawnEnemy(
  s: Snap,
  opts: {
    kind?: EnemyKind
    fromX?: number
    fromY?: number
    target?: { x: number; y: number }
    canSplit?: boolean
  } = {},
) {
  const kind = opts.kind ?? 'icbm'
  const tgt = opts.target ?? pickTarget(s)
  const x = opts.fromX ?? Math.random() * (W - 40) + 20
  const y = opts.fromY ?? -8
  const spd = waveSpeed(s.wave) * (kind === 'smart' ? 0.92 : 1)
  const dx = tgt.x - x
  const dy = tgt.y - y
  const len = Math.hypot(dx, dy) || 1
  s.enemies.push({
    kind,
    x,
    y,
    tx: tgt.x,
    ty: tgt.y,
    vx: (dx / len) * spd,
    vy: (dy / len) * spd,
    trail: [],
    canSplit:
      kind === 'icbm' &&
      (opts.canSplit ?? Math.random() < waveSplitChance(s.wave)),
  })
}

function spawnFlier(s: Snap) {
  const kind: Flier['kind'] = Math.random() < 0.5 ? 'bomber' : 'sat'
  const fromLeft = Math.random() < 0.5
  const speed = kind === 'bomber' ? 1.15 + s.wave * 0.04 : 1.55 + s.wave * 0.05
  s.fliers.push({
    kind,
    x: fromLeft ? -30 : W + 30,
    y: 90 + Math.random() * 70,
    vx: fromLeft ? speed : -speed,
    dropsLeft: kind === 'bomber' ? 2 + Math.floor(s.wave / 4) : 1 + Math.floor(s.wave / 5),
    dropAcc: 400 + Math.random() * 500,
    dropEvery: kind === 'bomber' ? 900 - Math.min(400, s.wave * 25) : 1100 - Math.min(450, s.wave * 30),
  })
}

function nearestBattery(s: Snap, clickX: number): number {
  let best = 0
  let bestD = Infinity
  for (let i = 0; i < s.batteries.length; i++) {
    const b = s.batteries[i]
    if (b.ammo <= 0) continue
    const d = Math.abs(b.x - clickX)
    if (d < bestD) {
      bestD = d
      best = i
    }
  }
  for (let i = 0; i < s.batteries.length; i++) {
    if (s.batteries[i].ammo > 0) return i
  }
  return best
}

function addExplosion(s: Snap, x: number, y: number, maxR = EXPLOSION_MAX_R, hot = true) {
  s.explosions.push({
    x,
    y,
    r: 4,
    maxR,
    life: hot ? 28 : 18,
    maxLife: hot ? 28 : 18,
    hot,
  })
}

function destroyEnemiesInRadius(s: Snap, x: number, y: number, r: number, beep: (fn: () => void) => void) {
  const hit: Enemy[] = []
  for (const e of s.enemies) {
    const d = Math.hypot(e.x - x, e.y - y)
    // Smart bombs need a near-center hit (classic “must explode next to them”)
    const killR = e.kind === 'smart' ? r * 0.38 : r
    if (d <= killR) hit.push(e)
  }
  for (const e of hit) {
    const idx = s.enemies.indexOf(e)
    if (idx >= 0) s.enemies.splice(idx, 1)
    s.score += (e.kind === 'smart' ? 125 : 25) * s.wave
    beep(sfx.hit)
  }

  // Fliers die in the blast
  const deadFliers: Flier[] = []
  for (const f of s.fliers) {
    if (Math.hypot(f.x - x, f.y - y) <= r * 0.85) deadFliers.push(f)
  }
  for (const f of deadFliers) {
    const idx = s.fliers.indexOf(f)
    if (idx >= 0) s.fliers.splice(idx, 1)
    s.score += (f.kind === 'bomber' ? 100 : 100) * s.wave
    beep(sfx.hit)
  }

  if (hit.length > 0 || deadFliers.length > 0) beep(sfx.boom)
}

function steerSmartBombs(s: Snap, dt: number) {
  for (const e of s.enemies) {
    if (e.kind !== 'smart') continue
    let avoidX = 0
    let avoidY = 0
    let near = false
    for (const ex of s.explosions) {
      if (!ex.hot || ex.r < 10) continue
      const d = Math.hypot(e.x - ex.x, e.y - ex.y)
      const danger = ex.r + 28
      if (d < danger && d > 1) {
        near = true
        const push = (danger - d) / danger
        avoidX += ((e.x - ex.x) / d) * push
        avoidY += ((e.y - ex.y) / d) * push
      }
    }
    if (!near) continue
    const spd = Math.hypot(e.vx, e.vy) || waveSpeed(s.wave)
    // Prefer horizontal dodge; still drift toward target
    const toTx = e.tx - e.x
    const toTy = e.ty - e.y
    const tLen = Math.hypot(toTx, toTy) || 1
    let nx = toTx / tLen + avoidX * 2.4
    let ny = toTy / tLen + avoidY * 1.2
    // Keep generally descending
    ny = Math.max(0.35, ny)
    const nLen = Math.hypot(nx, ny) || 1
    e.vx = (nx / nLen) * spd
    e.vy = (ny / nLen) * spd
    e.x += avoidX * spd * 0.35 * (dt / 16)
  }
}

function maybeSplitMirv(s: Snap, e: Enemy) {
  if (!e.canSplit || e.kind !== 'icbm') return
  if (e.y < 70 || e.y > 240) return
  if (Math.random() > 0.012) return
  e.canSplit = false
  const baseAng = Math.atan2(e.vy, e.vx)
  const spd = Math.hypot(e.vx, e.vy) * 0.95
  for (const sign of [-1, 1] as const) {
    const ang = baseAng + sign * (0.35 + Math.random() * 0.25)
    const childT = pickTarget(s)
    s.enemies.push({
      kind: 'icbm',
      x: e.x,
      y: e.y,
      tx: childT.x,
      ty: childT.y,
      vx: Math.cos(ang) * spd,
      vy: Math.abs(Math.sin(ang)) * spd + 0.15,
      trail: [],
      canSplit: false,
    })
  }
}

export function MissileGame({ onBack }: { onBack: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const state = useRef<Snap>(createSnap())
  const missileImg = useRef<HTMLImageElement | null>(null)
  const [, bump] = useState(0)
  const refresh = useCallback(() => bump((n) => n + 1), [])
  const [hi, setHi] = useState(() => getHighScore('missile'))

  useEffect(() => {
    const img = new Image()
    img.src = '/arcade/missile/warhead.png'
    img.onload = () => {
      missileImg.current = img
    }
  }, [])

  const beep = useCallback((fn: () => void) => {
    if (!state.current.muted) fn()
  }, [])

  const restart = useCallback(() => {
    state.current = createSnap(1)
    beep(sfx.click)
    refresh()
  }, [beep, refresh])

  const togglePause = useCallback(() => {
    const s = state.current
    if (s.over || !s.started) return
    s.paused = !s.paused
    beep(sfx.pause)
    refresh()
  }, [beep, refresh])

  const fireAt = useCallback(
    (canvasX: number, canvasY: number) => {
      const s = state.current
      if (s.paused || s.over) return
      s.started = true
      if (!s.waveActive && waveFullySpawned(s) && s.enemies.length === 0 && s.fliers.length === 0) {
        s.waveActive = true
      }
      const idx = nearestBattery(s, canvasX)
      const bat = s.batteries[idx]
      if (bat.ammo <= 0) {
        beep(sfx.warn)
        return
      }
      bat.ammo -= 1
      unlockAudio()
      beep(sfx.shoot)
      const tx = Math.max(20, Math.min(W - 20, canvasX))
      const ty = Math.max(40, Math.min(GROUND_Y - 10, canvasY))
      const dx = tx - bat.x
      const dy = ty - (GROUND_Y - 8)
      const len = Math.hypot(dx, dy) || 1
      s.interceptors.push({
        x: bat.x,
        y: GROUND_Y - 8,
        tx,
        ty,
        vx: (dx / len) * INTERCEPTOR_SPEED,
        vy: (dy / len) * INTERCEPTOR_SPEED,
        batteryIdx: idx,
      })
    },
    [beep],
  )

  const startNextWave = useCallback(
    (beepFn: (fn: () => void) => void) => {
      const s = state.current
      const survived = aliveCities(s).length
      s.score += survived * 100 * s.wave
      // leftover ammo bonus (classic vibe)
      const ammoLeft = s.batteries.reduce((a, b) => a + b.ammo, 0)
      s.score += ammoLeft * 5 * s.wave
      if (survived > 0) beepFn(sfx.life)
      s.wave += 1
      beepFn(sfx.level)
      const maxAmmo = waveAmmo(s.wave)
      for (const b of s.batteries) {
        b.ammo = maxAmmo
        b.maxAmmo = maxAmmo
      }
      s.waveIcbm = waveIcbmCount(s.wave)
      s.waveSmart = waveSmartCount(s.wave)
      s.waveFliers = waveFlierCount(s.wave)
      s.spawnedIcbm = 0
      s.spawnedSmart = 0
      s.spawnedFliers = 0
      s.waveActive = false
      s.spawnAcc = 0
      s.smartAcc = 600
      s.flierAcc = 700
      s.spawnInterval = waveSpawnInterval(s.wave)
      s.waveClearTimer = 0
      s.enemies = []
      s.fliers = []
    },
    [],
  )

  const gameOver = useCallback(
    (beepFn: (fn: () => void) => void) => {
      const s = state.current
      s.over = true
      beepFn(sfx.die)
      setHi((h) => Math.max(h, s.score))
      refresh()
    },
    [refresh],
  )

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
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
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [restart, togglePause])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    function pointerToGame(e: PointerEvent) {
      const rect = canvas!.getBoundingClientRect()
      return {
        x: ((e.clientX - rect.left) / rect.width) * W,
        y: ((e.clientY - rect.top) / rect.height) * H,
      }
    }

    function onDown(e: PointerEvent) {
      unlockAudio()
      const p = pointerToGame(e)
      fireAt(p.x, p.y)
    }

    canvas.addEventListener('pointerdown', onDown)
    return () => canvas.removeEventListener('pointerdown', onDown)
  }, [fireAt])

  useEffect(() => {
    let raf = 0
    let last = performance.now()

    const loop = (now: number) => {
      const dt = Math.min(32, now - last)
      last = now
      const s = state.current
      s.now = now

      if (!s.over && !s.paused) {
        if (s.started) {
          // spawn ICBMs
          if (s.spawnedIcbm < s.waveIcbm) {
            s.spawnAcc += dt
            while (s.spawnAcc >= s.spawnInterval && s.spawnedIcbm < s.waveIcbm) {
              s.spawnAcc -= s.spawnInterval
              spawnEnemy(s, { kind: 'icbm' })
              s.spawnedIcbm += 1
            }
          }

          // smart bombs (wave 6+)
          if (s.spawnedSmart < s.waveSmart) {
            s.smartAcc += dt
            const smartInterval = Math.max(700, 1600 - s.wave * 60)
            while (s.smartAcc >= smartInterval && s.spawnedSmart < s.waveSmart) {
              s.smartAcc -= smartInterval
              spawnEnemy(s, { kind: 'smart', canSplit: false })
              s.spawnedSmart += 1
            }
          }

          // bombers / satellites (wave 2+)
          if (s.spawnedFliers < s.waveFliers) {
            s.flierAcc += dt
            const flierInterval = Math.max(1400, 3200 - s.wave * 120)
            while (s.flierAcc >= flierInterval && s.spawnedFliers < s.waveFliers) {
              s.flierAcc -= flierInterval
              spawnFlier(s)
              s.spawnedFliers += 1
            }
          }

          if (waveFullySpawned(s)) s.waveActive = true

          // fliers move & drop
          for (const f of s.fliers) {
            f.x += f.vx * (dt / 16)
            if (f.dropsLeft > 0) {
              f.dropAcc += dt
              if (f.dropAcc >= f.dropEvery) {
                f.dropAcc = 0
                f.dropsLeft -= 1
                spawnEnemy(s, {
                  kind: 'icbm',
                  fromX: f.x,
                  fromY: f.y + 8,
                  canSplit: s.wave >= 5 && Math.random() < 0.2,
                })
              }
            }
          }
          s.fliers = s.fliers.filter((f) => f.x > -60 && f.x < W + 60)

          // interceptors
          for (const ic of s.interceptors) {
            ic.x += ic.vx * (dt / 16)
            ic.y += ic.vy * (dt / 16)
            const dist = Math.hypot(ic.tx - ic.x, ic.ty - ic.y)
            if (dist < INTERCEPTOR_SPEED * (dt / 16) + 2) {
              addExplosion(s, ic.tx, ic.ty, EXPLOSION_MAX_R, true)
              destroyEnemiesInRadius(s, ic.tx, ic.ty, EXPLOSION_MAX_R * 0.85, beep)
              ic.x = ic.tx
              ic.y = ic.ty - 999
            }
          }
          s.interceptors = s.interceptors.filter((ic) => ic.y > -100)

          // explosions expand & chain-destroy
          for (const ex of s.explosions) {
            ex.life -= dt / 16
            ex.r = ex.maxR * (1 - Math.max(0, ex.life / ex.maxLife) ** 1.6)
            if (ex.hot && ex.r > 8) {
              destroyEnemiesInRadius(s, ex.x, ex.y, ex.r * 0.92, beep)
            }
          }
          s.explosions = s.explosions.filter((ex) => ex.life > 0)

          steerSmartBombs(s, dt)

          // enemy missiles
          for (const e of s.enemies) {
            e.trail.push({ x: e.x, y: e.y })
            if (e.trail.length > 14) e.trail.shift()
            e.x += e.vx * (dt / 16)
            e.y += e.vy * (dt / 16)
            maybeSplitMirv(s, e)

            if (e.y >= e.ty - 4) {
              for (const c of s.cities) {
                if (!c.alive) continue
                const cx = c.x + c.w / 2
                if (Math.abs(e.x - cx) < c.w * 0.6 + 8) {
                  c.alive = false
                  addExplosion(s, cx, GROUND_Y - 12, 38, false)
                  beep(sfx.die)
                  s.flash = 12
                  s.lastCityHit = now
                  if (aliveCities(s).length === 0) gameOver(beep)
                  break
                }
              }
              // also wipe a battery if hit near one
              for (const b of s.batteries) {
                if (b.ammo <= 0) continue
                if (Math.abs(e.x - b.x) < 28) {
                  b.ammo = 0
                  addExplosion(s, b.x, GROUND_Y - 16, 32, false)
                  beep(sfx.warn)
                }
              }
              e.y = H + 50
            }
          }
          s.enemies = s.enemies.filter((e) => e.y < H + 40)

          // wave clear
          if (
            s.waveActive &&
            waveFullySpawned(s) &&
            s.enemies.length === 0 &&
            s.fliers.length === 0 &&
            s.interceptors.length === 0 &&
            s.explosions.every((ex) => !ex.hot || ex.life < ex.maxLife * 0.4)
          ) {
            s.waveClearTimer += dt
            if (s.waveClearTimer > 1200) {
              if (aliveCities(s).length === 0) {
                gameOver(beep)
              } else {
                startNextWave(beep)
              }
            }
          } else {
            s.waveClearTimer = 0
          }

          if (aliveCities(s).length === 0 && s.enemies.some((e) => e.y >= GROUND_Y - 20)) {
            gameOver(beep)
          }
        }

        if (s.flash > 0) s.flash -= dt / 16
      }

      // render
      const canvas = canvasRef.current
      if (canvas) {
        const ctx = canvas.getContext('2d')
        if (ctx) {
          const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y)
          sky.addColorStop(0, '#060818')
          sky.addColorStop(0.45, '#0a1230')
          sky.addColorStop(1, '#121828')
          ctx.fillStyle = sky
          ctx.fillRect(0, 0, W, H)

          // stars
          for (const st of s.stars) {
            const a = 0.35 + Math.sin(now * st.tw + st.ph) * 0.25
            ctx.globalAlpha = a
            ctx.fillStyle = '#e8eeff'
            ctx.beginPath()
            ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2)
            ctx.fill()
          }
          ctx.globalAlpha = 1

          // distant horizon glow
          const horizon = ctx.createLinearGradient(0, GROUND_Y - 80, 0, GROUND_Y)
          horizon.addColorStop(0, 'rgba(40,80,140,0)')
          horizon.addColorStop(1, 'rgba(60,100,160,0.12)')
          ctx.fillStyle = horizon
          ctx.fillRect(0, GROUND_Y - 80, W, 80)

          // ground
          ctx.fillStyle = '#1a2030'
          ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y)
          ctx.fillStyle = 'rgba(80,120,180,0.15)'
          ctx.fillRect(0, GROUND_Y, W, 2)

          // cities
          for (const c of s.cities) {
            const bh = 22 + (c.w * 0.35)
            const bx = c.x
            const by = GROUND_Y - bh
            if (c.alive) {
              const glow = ctx.createLinearGradient(bx, by, bx, GROUND_Y)
              glow.addColorStop(0, `hsla(${c.hue}, 60%, 55%, 0.9)`)
              glow.addColorStop(1, `hsla(${c.hue}, 50%, 35%, 0.95)`)
              ctx.fillStyle = glow
              roundRect(ctx, bx + 2, by, c.w - 4, bh, 3)
              ctx.fill()

              // windows
              const cols = Math.max(2, Math.floor(c.w / 10))
              const rows = 3
              for (let r = 0; r < rows; r++) {
                for (let col = 0; col < cols; col++) {
                  if ((r + col) % 3 === 0) continue
                  const wx = bx + 6 + col * ((c.w - 12) / cols)
                  const wy = by + 5 + r * 6
                  ctx.fillStyle = `rgba(255,220,120,${0.5 + Math.sin(now * 0.003 + col + r) * 0.2})`
                  ctx.fillRect(wx, wy, 4, 3)
                }
              }

              // city glow base
              ctx.fillStyle = `hsla(${c.hue}, 70%, 50%, 0.18)`
              ctx.beginPath()
              ctx.ellipse(bx + c.w / 2, GROUND_Y - 2, c.w * 0.55, 6, 0, 0, Math.PI * 2)
              ctx.fill()
            } else {
              ctx.fillStyle = 'rgba(40,30,30,0.6)'
              ctx.fillRect(bx + 4, GROUND_Y - 8, c.w - 8, 6)
              ctx.fillStyle = 'rgba(255,80,40,0.25)'
              ctx.beginPath()
              ctx.arc(bx + c.w / 2, GROUND_Y - 4, 10, 0, Math.PI * 2)
              ctx.fill()
            }
          }

          // batteries / launchers
          for (const b of s.batteries) {
            drawLauncher(ctx, b, now)
          }

          // enemy missiles (sprite + exhaust)
          for (const e of s.enemies) {
            for (let i = 1; i < e.trail.length; i++) {
              const t = e.trail[i]
              const prev = e.trail[i - 1]
              const a = (i / e.trail.length) * 0.7
              ctx.strokeStyle =
                e.kind === 'smart' ? `rgba(180,120,255,${a})` : `rgba(255,140,60,${a})`
              ctx.lineWidth = 2.5
              ctx.beginPath()
              ctx.moveTo(prev.x, prev.y)
              ctx.lineTo(t.x, t.y)
              ctx.stroke()
            }
            const ang = Math.atan2(e.vy, e.vx)
            if (e.kind === 'smart') {
              drawSmartBomb(ctx, e.x, e.y, now)
            } else {
              ctx.fillStyle = `rgba(255,200,80,${0.45 + Math.random() * 0.35})`
              ctx.beginPath()
              ctx.arc(e.x - Math.cos(ang) * 10, e.y - Math.sin(ang) * 10, 3 + Math.random() * 2, 0, Math.PI * 2)
              ctx.fill()
              drawEnemyMissile(ctx, e.x, e.y, ang, missileImg.current)
            }
          }

          // bombers / satellites
          for (const f of s.fliers) {
            drawFlier(ctx, f, now)
          }

          // interceptors — small blue missiles
          for (const ic of s.interceptors) {
            const ang = Math.atan2(ic.vy, ic.vx)
            ctx.strokeStyle = 'rgba(120,200,255,0.55)'
            ctx.lineWidth = 2
            ctx.beginPath()
            ctx.moveTo(ic.x, ic.y)
            ctx.lineTo(ic.x - Math.cos(ang) * 14, ic.y - Math.sin(ang) * 14)
            ctx.stroke()
            drawInterceptorMissile(ctx, ic.x, ic.y, ang)
          }

          // explosions
          for (const ex of s.explosions) {
            const t = 1 - ex.life / ex.maxLife
            const inner = ex.r * 0.35
            const grad = ctx.createRadialGradient(ex.x, ex.y, 0, ex.x, ex.y, ex.r)
            if (ex.hot) {
              grad.addColorStop(0, `rgba(255,255,220,${0.95 - t * 0.5})`)
              grad.addColorStop(0.35, `rgba(255,180,60,${0.75 - t * 0.5})`)
              grad.addColorStop(0.7, `rgba(255,80,40,${0.45 - t * 0.4})`)
              grad.addColorStop(1, 'rgba(255,40,20,0)')
            } else {
              grad.addColorStop(0, `rgba(255,120,60,${0.6 - t * 0.5})`)
              grad.addColorStop(1, 'rgba(255,40,20,0)')
            }
            ctx.fillStyle = grad
            ctx.beginPath()
            ctx.arc(ex.x, ex.y, ex.r, 0, Math.PI * 2)
            ctx.fill()
            if (ex.hot) {
              ctx.fillStyle = `rgba(255,255,255,${0.7 - t * 0.6})`
              ctx.beginPath()
              ctx.arc(ex.x, ex.y, inner, 0, Math.PI * 2)
              ctx.fill()
            }
          }

          // HUD strip
          ctx.fillStyle = 'rgba(255,255,255,0.06)'
          ctx.fillRect(0, 0, W, 28)
          ctx.fillStyle = '#c9d4e2'
          ctx.font = '600 12px IBM Plex Mono, monospace'
          ctx.fillText(`WAVE ${s.wave}`, 12, 18)
          ctx.fillText(`CITIES ${aliveCities(s).length}/6`, 90, 18)
          const ammoL = s.batteries[0]?.ammo ?? 0
          const ammoC = s.batteries[1]?.ammo ?? 0
          const ammoR = s.batteries[2]?.ammo ?? 0
          ctx.fillText(`AMMO L${ammoL} · C${ammoC} · R${ammoR}`, 210, 18)
          if (s.waveActive && waveFullySpawned(s) && s.enemies.length === 0 && s.fliers.length === 0) {
            ctx.fillStyle = '#7dffb2'
            ctx.fillText('WAVE CLEAR', 430, 18)
          } else {
            ctx.fillStyle = '#8899aa'
            const inbound =
              Math.max(0, waveInboundBudget(s) - waveInboundSpawned(s)) +
              s.enemies.length +
              s.fliers.length
            ctx.fillText(`INBOUND ${inbound}`, 430, 18)
          }

          if (s.flash > 0) {
            ctx.fillStyle = `rgba(255,60,40,${Math.min(0.35, s.flash * 0.03)})`
            ctx.fillRect(0, 0, W, H)
          }

          if (!s.started && !s.over) {
            ctx.fillStyle = 'rgba(8,12,18,0.5)'
            ctx.fillRect(0, H / 2 - 36, W, 72)
            ctx.fillStyle = '#e8eef4'
            ctx.font = '600 16px Barlow, sans-serif'
            ctx.textAlign = 'center'
            ctx.fillText('Tap / click to launch interceptors', W / 2, H / 2 - 4)
            ctx.font = '500 13px Barlow, sans-serif'
            ctx.fillStyle = '#9ab0c8'
            ctx.fillText('10 ABMs per battery · MIRVs, fliers & smart bombs later', W / 2, H / 2 + 18)
            ctx.textAlign = 'start'
          }
        }
      }

      raf = requestAnimationFrame(loop)
    }

    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [beep, gameOver, startNextWave])

  const s = state.current
  const citiesLeft = aliveCities(s).length

  return (
    <GameShell
      title="Missile Defender"
      gameId="missile"
      cabinetTag="Missile Defender"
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
      overlayHint={s.over ? `Wave ${s.wave} · ${citiesLeft} cities lost` : undefined}
      extraStats={
        <>
          <span>
            <em>Wave</em> {s.wave}
          </span>
          <span>
            <em>Cities</em> {citiesLeft}/6
          </span>
          <span>
            <em>Ammo</em> {s.batteries.reduce((a, b) => a + b.ammo, 0)}
          </span>
          <span>
            <em>Inbound</em>{' '}
            {Math.max(0, waveInboundBudget(s) - waveInboundSpawned(s)) +
              s.enemies.length +
              s.fliers.length}
          </span>
        </>
      }
      controls={
        <>
          <span>Click / tap to fire nearest battery</span>
          <span>Wave 2+: bombers & satellites · Wave 6+: smart bombs</span>
          <span>10 ABMs each · MIRVs split mid-air</span>
          <span>P / Esc pause · R restart</span>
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

/** Ground battery — bunker + silo tubes + radar. */
function drawLauncher(ctx: CanvasRenderingContext2D, b: Battery, now: number) {
  const bx = b.x
  const by = GROUND_Y

  // concrete pad
  ctx.fillStyle = '#2a3344'
  ctx.beginPath()
  ctx.ellipse(bx, by - 2, 28, 8, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#1a2230'
  roundRect(ctx, bx - 22, by - 18, 44, 16, 3)
  ctx.fill()

  // bunker face
  const face = ctx.createLinearGradient(bx - 20, by - 34, bx + 20, by - 10)
  face.addColorStop(0, '#4a5a70')
  face.addColorStop(0.5, '#2e3a4c')
  face.addColorStop(1, '#1c2533')
  ctx.fillStyle = face
  roundRect(ctx, bx - 18, by - 32, 36, 22, 4)
  ctx.fill()
  ctx.strokeStyle = 'rgba(160,190,220,0.25)'
  ctx.lineWidth = 1
  ctx.stroke()

  // three silo tubes with visible warheads when ammo remains
  for (let i = 0; i < 3; i++) {
    const tx = bx + (i - 1) * 9
    ctx.fillStyle = '#0e141c'
    roundRect(ctx, tx - 3.5, by - 36, 7, 14, 2)
    ctx.fill()
    if (b.ammo > i) {
      ctx.fillStyle = '#9ec9ff'
      ctx.beginPath()
      ctx.moveTo(tx, by - 41)
      ctx.lineTo(tx - 3.2, by - 33)
      ctx.lineTo(tx + 3.2, by - 33)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#e85a2a'
      ctx.fillRect(tx - 1.5, by - 33, 3, 5)
    }
  }

  // radar dish
  ctx.strokeStyle = b.ammo > 0 ? '#6bc1ff' : '#556070'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(bx + 16, by - 28, 6, -Math.PI * 0.2, Math.PI * 1.1)
  ctx.stroke()
  ctx.fillStyle = b.ammo > 0 ? '#6bc1ff' : '#556070'
  ctx.beginPath()
  ctx.arc(bx + 16, by - 28, 2, 0, Math.PI * 2)
  ctx.fill()

  // ammo pips
  const pips = Math.min(10, b.maxAmmo)
  for (let i = 0; i < pips; i++) {
    const on = i < Math.round((b.ammo / b.maxAmmo) * pips)
    ctx.fillStyle = on ? '#7dffb2' : 'rgba(255,255,255,0.12)'
    ctx.fillRect(bx - 16 + i * 3.4, by - 8, 2.6, 4)
  }

  if (b.ammo <= 2 && b.ammo > 0) {
    ctx.strokeStyle = `rgba(255,180,60,${0.45 + Math.sin(now * 0.01) * 0.35})`
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(bx, by - 22, 20, 0, Math.PI * 2)
    ctx.stroke()
  }

  if (b.ammo <= 0) {
    ctx.fillStyle = 'rgba(255,80,60,0.75)'
    ctx.font = '700 8px IBM Plex Mono, monospace'
    ctx.textAlign = 'center'
    ctx.fillText('EMPTY', bx, by - 42)
    ctx.textAlign = 'start'
  }
}

function drawFlier(ctx: CanvasRenderingContext2D, f: Flier, now: number) {
  ctx.save()
  ctx.translate(f.x, f.y)
  if (f.vx < 0) ctx.scale(-1, 1)
  if (f.kind === 'bomber') {
    ctx.fillStyle = '#c8d0dc'
    ctx.beginPath()
    ctx.ellipse(0, 0, 22, 7, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#8a94a4'
    ctx.fillRect(-6, -10, 14, 8)
    ctx.fillStyle = '#e85a2a'
    ctx.fillRect(14, -2, 8, 3)
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(-8, 0)
    ctx.lineTo(-18, 10)
    ctx.moveTo(-8, 0)
    ctx.lineTo(-18, -10)
    ctx.stroke()
  } else {
    const pulse = 0.85 + Math.sin(now * 0.008) * 0.15
    ctx.fillStyle = `rgba(160,220,255,${pulse})`
    ctx.beginPath()
    ctx.arc(0, 0, 9, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#7eb6ff'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.ellipse(0, 0, 18, 5, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#ffc53d'
    ctx.beginPath()
    ctx.arc(0, 0, 3, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function drawSmartBomb(ctx: CanvasRenderingContext2D, x: number, y: number, now: number) {
  const pulse = 0.7 + Math.sin(now * 0.02) * 0.3
  ctx.save()
  ctx.translate(x, y)
  ctx.fillStyle = `rgba(180,100,255,${0.25 * pulse})`
  ctx.beginPath()
  ctx.arc(0, 0, 14, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#b070ff'
  ctx.beginPath()
  ctx.moveTo(0, -8)
  ctx.lineTo(7, 0)
  ctx.lineTo(0, 8)
  ctx.lineTo(-7, 0)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#f0e8ff'
  ctx.beginPath()
  ctx.arc(0, 0, 3, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawEnemyMissile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  img: HTMLImageElement | null,
) {
  ctx.save()
  ctx.translate(x, y)
  // sprite faces up (−Y); velocity angle 0 is +X
  ctx.rotate(angle + Math.PI / 2)
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.shadowColor = '#ff6a30'
    ctx.shadowBlur = 10
    ctx.drawImage(img, -12, -12, 24, 24)
    ctx.shadowBlur = 0
  } else {
    // vector fallback — warhead + body + fins
    ctx.fillStyle = '#c0c8d4'
    ctx.beginPath()
    ctx.moveTo(0, -14)
    ctx.lineTo(5, -4)
    ctx.lineTo(5, 8)
    ctx.lineTo(0, 12)
    ctx.lineTo(-5, 8)
    ctx.lineTo(-5, -4)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#e85a2a'
    ctx.beginPath()
    ctx.moveTo(0, -14)
    ctx.lineTo(4, -6)
    ctx.lineTo(-4, -6)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#3a4558'
    ctx.beginPath()
    ctx.moveTo(-5, 4)
    ctx.lineTo(-10, 10)
    ctx.lineTo(-5, 8)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(5, 4)
    ctx.lineTo(10, 10)
    ctx.lineTo(5, 8)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

function drawInterceptorMissile(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle + Math.PI / 2)
  ctx.shadowColor = '#6bc1ff'
  ctx.shadowBlur = 8
  ctx.fillStyle = '#d8eefc'
  ctx.beginPath()
  ctx.moveTo(0, -11)
  ctx.lineTo(3.5, -2)
  ctx.lineTo(3.5, 6)
  ctx.lineTo(0, 9)
  ctx.lineTo(-3.5, 6)
  ctx.lineTo(-3.5, -2)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#3b6fd4'
  ctx.beginPath()
  ctx.moveTo(0, -11)
  ctx.lineTo(3, -4)
  ctx.lineTo(-3, -4)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#ffb454'
  ctx.fillRect(-2, 7, 4, 3)
  ctx.shadowBlur = 0
  ctx.restore()
}
