import { useCallback, useEffect, useRef, useState } from 'react'
import { GameShell } from '../GameShell'
import { formatScore, getHighScore } from '../scores'
import { sfx, unlockAudio } from '../sfx'

const W = 720
const H = 520
const GROUND_Y = H - 52
// Smaller blast and kill zones: you need a near-direct hit, not a lucky splash.
const EXPLOSION_MAX_R = 38
const IMPACT_KILL_R = 14
const BLAST_KILL_FRACTION = 0.6
const INTERCEPTOR_SPEED = 7.4
/** Armored warheads die in one shot only within this distance of the detonation. */
const ARMOR_CORE_R = 6

/** Early waves crawl; later waves ramp hard. */
function waveSpeed(wave: number): number {
  const base = 0.36 + (wave - 1) * 0.12
  const late = Math.max(0, wave - 5) * 0.1
  return Math.min(2.7, base + late)
}

/** Each missile gets its own speed: some crawl, some rush. The spread widens in later waves. */
function missileSpeedFactor(wave: number): number {
  const spread = Math.min(0.55, 0.3 + wave * 0.03)
  return 1 - spread + Math.random() * spread * 2
}

function waveMissileCount(wave: number): number {
  return 4 + wave * 2 + Math.floor(Math.max(0, wave - 1) / 2) * 2
}

function waveSpawnInterval(wave: number): number {
  return Math.max(340, 1550 - wave * 85)
}

function waveAmmo(wave: number): number {
  return Math.min(18, 14 + Math.floor((wave - 1) / 2))
}

function waveSplitChance(wave: number): number {
  if (wave < 5) return 0
  return Math.min(0.28, 0.06 + (wave - 5) * 0.035)
}

type City = { x: number; w: number; alive: boolean; hue: number; shield: boolean }
type Battery = {
  x: number
  ammo: number
  maxAmmo: number
  /** 0 = intact; each hit adds 1 (shown as scorch, smoke and cracks). Repaired each wave. */
  damage: number
  /** Time of the last hit and missiles lost, for the "-N" readout. */
  hitAt: number
  lost: number
}
type TrailPt = { x: number; y: number }

type EnemyKind = 'missile' | 'zigzag' | 'armored'

type Enemy = {
  kind: EnemyKind
  /** Drawn position; zigzag missiles swerve around their straight-line base path (bx, by). */
  x: number
  y: number
  bx: number
  by: number
  tx: number
  ty: number
  vx: number
  vy: number
  trail: TrailPt[]
  split: boolean
  hp: number
  phase: number
  amp: number
  /** Chain id that cannot hit this missile (split children are born inside the blast that split them). */
  immune: number
  /** Explosion ids that already damaged it, so one blast counts once. */
  hitBy: number[]
  hitAt: number
}

/** A bomber that crosses the sky dropping missiles, or the boss mothership. */
type Craft = {
  boss: boolean
  x: number
  y: number
  vx: number
  hp: number
  maxHp: number
  fireTimer: number
  shots: number
  maxShots: number
  leaving: boolean
  hitBy: number[]
  hitAt: number
}

type CrateKind = 'ammo' | 'shield' | 'city'
type Crate = { kind: CrateKind; x: number; baseX: number; y: number; t: number }
type Popup = { x: number; y: number; text: string; color: string; life: number }
type Banner = { title: string; sub: string; life: number }

type Interceptor = {
  chain: number
  x: number
  y: number
  tx: number
  ty: number
  vx: number
  vy: number
  batteryIdx: number
}

type Explosion = {
  id: number
  chain: number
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
  interceptors: Interceptor[]
  explosions: Explosion[]
  crafts: Craft[]
  crates: Crate[]
  popups: Popup[]
  banner: Banner | null
  bombersLeft: number
  bomberTimer: number
  bossLeft: number
  bossTimer: number
  cratesLeft: number
  crateTimer: number
  /** Kills per interceptor blast, for chain multipliers. */
  chains: Record<number, number>
  chainSeq: number
  expSeq: number
  stars: Star[]
  score: number
  wave: number
  waveTotal: number
  waveSpawned: number
  waveActive: boolean
  spawnAcc: number
  spawnInterval: number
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
    shield: false,
  }))
}

function buildBatteries(): Battery[] {
  const maxAmmo = waveAmmo(1)
  return [
    { x: W * 0.18, ammo: maxAmmo, maxAmmo, damage: 0, hitAt: 0, lost: 0 },
    { x: W * 0.5, ammo: maxAmmo, maxAmmo, damage: 0, hitAt: 0, lost: 0 },
    { x: W * 0.82, ammo: maxAmmo, maxAmmo, damage: 0, hitAt: 0, lost: 0 },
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
    interceptors: [],
    explosions: [],
    crafts: [],
    crates: [],
    popups: [],
    banner: null,
    bombersLeft: 0,
    bomberTimer: 0,
    bossLeft: 0,
    bossTimer: 0,
    cratesLeft: 0,
    crateTimer: 0,
    chains: {},
    chainSeq: 0,
    expSeq: 0,
    stars: buildStars(),
    score: 0,
    wave,
    waveTotal: waveMissileCount(wave),
    waveSpawned: 0,
    waveActive: false,
    spawnAcc: 0,
    spawnInterval: waveSpawnInterval(wave),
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

function createGame(wave = 1): Snap {
  const s = createSnap(wave)
  setupWaveExtras(s)
  return s
}

const WAVE_INTROS: Record<number, [string, string]> = {
  3: ['NEW: BOMBERS', 'Shoot the plane before it drops its missiles'],
  4: ['NEW: SUPPLY DROPS', 'Shoot the crate: ammo, a city shield or a rebuilt city'],
  5: ['MOTHERSHIP + ZIGZAG MISSILES', 'The boss takes several hits; zigzags swerve'],
  7: ['NEW: ARMORED WARHEADS', 'Two hits, or one dead-center hit'],
}

/** Bombers, the boss, supply drops and the wave banner for the current wave. */
function setupWaveExtras(s: Snap) {
  const w = s.wave
  const boss = w % 5 === 0
  s.bombersLeft = w < 3 ? 0 : Math.min(4, 1 + Math.floor((w - 3) / 3))
  s.bomberTimer = 2500 + Math.random() * 3000
  s.bossLeft = boss ? 1 : 0
  s.bossTimer = 1800
  s.cratesLeft = w < 4 ? 0 : boss ? 2 : w === 4 || Math.random() < 0.65 ? 1 : 0
  s.crateTimer = 4500 + Math.random() * 6000
  if (boss) s.waveTotal = Math.round(s.waveTotal * 0.6)
  s.chains = {}
  const intro = WAVE_INTROS[w] ?? (boss ? ['MOTHERSHIP INBOUND', 'Hit it several times before it escapes'] : null)
  s.banner = intro ? { title: intro[0], sub: intro[1], life: 3400 } : null
}

function pickKind(wave: number): EnemyKind {
  const armored = wave >= 7 ? Math.min(0.25, 0.08 + (wave - 7) * 0.025) : 0
  const zig = wave >= 5 ? Math.min(0.35, 0.12 + (wave - 5) * 0.03) : 0
  const r = Math.random()
  if (r < armored) return 'armored'
  if (r < armored + zig) return 'zigzag'
  return 'missile'
}

function addPopup(s: Snap, x: number, y: number, text: string, color = '#c9d4e2') {
  s.popups.push({ x: Math.max(50, Math.min(W - 50, x)), y, text, color, life: 1100 })
}

/** Points for a kill, multiplied by how many kills this blast has already made. */
function award(s: Snap, pts: number, chain: number, x: number, y: number) {
  const n = chain > 0 ? (s.chains[chain] ?? 0) + 1 : 1
  if (chain > 0) s.chains[chain] = n
  const total = pts * n
  s.score += total
  if (n >= 2) addPopup(s, x, y - 14, `×${n} CHAIN +${total}`, '#7dffb2')
  else addPopup(s, x, y - 14, `+${total}`, 'rgba(201,212,226,0.8)')
}

function spawnBomber(s: Snap) {
  const dir = Math.random() < 0.5 ? 1 : -1
  s.crafts.push({
    boss: false,
    x: dir > 0 ? -40 : W + 40,
    y: 58 + Math.random() * 55,
    vx: dir * Math.min(1.8, 0.9 + s.wave * 0.04),
    hp: 1,
    maxHp: 1,
    fireTimer: 700 + Math.random() * 600,
    shots: 0,
    maxShots: 3 + Math.floor(s.wave / 6),
    leaving: false,
    hitBy: [],
    hitAt: 0,
  })
}

function spawnBoss(s: Snap) {
  const hp = 6 + (s.wave / 5 - 1) * 3
  s.crafts.push({
    boss: true,
    x: -90,
    y: 78,
    vx: 0.55 + s.wave * 0.02,
    hp,
    maxHp: hp,
    fireTimer: 1600,
    shots: 0,
    maxShots: 8 + (s.wave / 5) * 2,
    leaving: false,
    hitBy: [],
    hitAt: 0,
  })
}

function spawnCrate(s: Snap) {
  const dead = s.cities.some((c) => !c.alive)
  const r = Math.random()
  const kind: CrateKind = dead && r < 0.3 ? 'city' : r < 0.62 ? 'ammo' : 'shield'
  const x = 90 + Math.random() * (W - 180)
  s.crates.push({ kind, x, baseX: x, y: -24, t: Math.random() * 6 })
}

function collectCrate(s: Snap, c: Crate, beep: (fn: () => void) => void) {
  let kind = c.kind
  const dead = s.cities.filter((ct) => !ct.alive)
  const bare = s.cities.filter((ct) => ct.alive && !ct.shield)
  if (kind === 'city' && dead.length === 0) kind = 'shield'
  if (kind === 'shield' && bare.length === 0) kind = 'ammo'
  if (kind === 'city') {
    const ct = dead[Math.floor(Math.random() * dead.length)]
    ct.alive = true
    addPopup(s, ct.x + ct.w / 2, GROUND_Y - 50, 'CITY REBUILT', '#7dffb2')
  } else if (kind === 'shield') {
    const ct = bare[Math.floor(Math.random() * bare.length)]
    ct.shield = true
    addPopup(s, ct.x + ct.w / 2, GROUND_Y - 56, 'CITY SHIELD', '#8fd3ff')
  } else {
    for (const b of s.batteries) b.ammo = b.maxAmmo
    addPopup(s, c.x, c.y - 20, 'AMMO RESUPPLIED', '#ffd27a')
  }
  s.score += 50 * s.wave
  beep(sfx.life)
}

function aliveCities(s: Snap): City[] {
  return s.cities.filter((c) => c.alive)
}

const BATTERY_HIT_HALF_W = 26

function pickTarget(s: Snap): { x: number; y: number } {
  // Some missiles go for the batteries, more often in later waves.
  const armed = s.batteries.filter((b) => b.ammo > 0)
  if (armed.length > 0 && Math.random() < Math.min(0.3, 0.14 + s.wave * 0.02)) {
    const b = armed[Math.floor(Math.random() * armed.length)]
    return { x: b.x, y: GROUND_Y - 6 }
  }
  const cities = aliveCities(s)
  if (cities.length === 0) return { x: W / 2, y: GROUND_Y }
  const c = cities[Math.floor(Math.random() * cities.length)]
  return { x: c.x + c.w / 2, y: GROUND_Y - 6 }
}

function spawnEnemy(
  s: Snap,
  fromX?: number,
  fromY?: number,
  target?: { x: number; y: number },
  kind: EnemyKind = pickKind(s.wave),
) {
  const tgt = target ?? pickTarget(s)
  const x = fromX ?? Math.random() * (W - 40) + 20
  const y = fromY ?? -8
  const kindSpeed = kind === 'armored' ? 0.75 : kind === 'zigzag' ? 0.9 : 1
  const spd = waveSpeed(s.wave) * missileSpeedFactor(s.wave) * kindSpeed
  const dx = tgt.x - x
  const dy = tgt.y - y
  const len = Math.hypot(dx, dy) || 1
  s.enemies.push({
    kind,
    x,
    y,
    bx: x,
    by: y,
    tx: tgt.x,
    ty: tgt.y,
    vx: (dx / len) * spd,
    vy: (dy / len) * spd,
    trail: [],
    split: kind === 'missile' && Math.random() < waveSplitChance(s.wave),
    hp: kind === 'armored' ? 2 : 1,
    phase: Math.random() * Math.PI * 2,
    amp: 26 + Math.random() * 16,
    immune: 0,
    hitBy: [],
    hitAt: 0,
  })
}

/** The battery closest to the aim point that still has missiles (-1 if all are empty). */
function nearestBattery(s: Snap, aimX: number, aimY: number): number {
  let best = -1
  let bestD = Infinity
  for (let i = 0; i < s.batteries.length; i++) {
    const b = s.batteries[i]
    if (b.ammo <= 0) continue
    const d = Math.hypot(b.x - aimX, GROUND_Y - 8 - aimY)
    if (d < bestD) {
      bestD = d
      best = i
    }
  }
  return best
}

/** A hit knocks out half the battery's remaining missiles (at least 3). */
function damageBattery(b: Battery, now: number) {
  const lost = Math.min(b.ammo, Math.max(3, Math.ceil(b.ammo / 2)))
  b.ammo -= lost
  b.damage += 1
  b.hitAt = now
  b.lost = lost
}

function addExplosion(s: Snap, x: number, y: number, maxR = EXPLOSION_MAX_R, hot = true, chain = 0): Explosion {
  const ex: Explosion = {
    id: ++s.expSeq,
    chain,
    x,
    y,
    r: 4,
    maxR,
    life: hot ? 28 : 18,
    maxLife: hot ? 28 : 18,
    hot,
  }
  s.explosions.push(ex)
  return ex
}

/**
 * Everything inside radius r of a blast takes one hit (once per blast). A direct hit
 * (the interceptor's detonation point) destroys armored warheads outright.
 */
function hitInRadius(
  s: Snap,
  x: number,
  y: number,
  r: number,
  ex: Explosion,
  direct: boolean,
  beep: (fn: () => void) => void,
) {
  let boom = false
  for (const e of [...s.enemies]) {
    if (e.immune === ex.chain && ex.chain > 0) continue
    if (e.hitBy.includes(ex.id)) continue
    const dist = Math.hypot(e.x - x, e.y - y)
    if (dist > r + (e.kind === 'armored' ? 3 : 0)) continue
    e.hitBy.push(ex.id)
    // armor only breaks in one shot on a dead-center hit
    const deadCenter = direct && (e.kind !== 'armored' || dist <= ARMOR_CORE_R)
    e.hp -= deadCenter ? e.hp : 1
    if (e.hp > 0) {
      e.hitAt = s.now
      beep(sfx.hit)
      addPopup(s, e.x, e.y - 14, 'ARMOR CRACKED', '#ffd27a')
      continue
    }
    const idx = s.enemies.indexOf(e)
    if (idx >= 0) s.enemies.splice(idx, 1)
    boom = true
    beep(sfx.hit)
    award(s, (e.kind === 'armored' ? 60 : e.kind === 'zigzag' ? 35 : 25) * s.wave, ex.chain, e.x, e.y)
    // the warhead goes off too, and can catch missiles flying close by
    addExplosion(s, e.x, e.y, 20, true, ex.chain)
    if (e.split) {
      const perp = Math.atan2(e.vy, e.vx) + Math.PI / 2
      const spd = Math.hypot(e.vx, e.vy) * 0.85
      for (const sign of [-1, 1]) {
        spawnEnemy(s, e.x, e.y, { x: e.x + Math.cos(perp) * sign * 80, y: e.ty }, 'missile')
        const child = s.enemies[s.enemies.length - 1]
        child.vx = Math.cos(Math.atan2(e.ty - e.y, e.tx - e.x) + sign * 0.45) * spd
        child.vy = Math.sin(Math.atan2(e.ty - e.y, e.tx - e.x) + sign * 0.45) * spd
        child.split = false
        child.immune = ex.chain
      }
    }
  }
  for (const c of [...s.crafts]) {
    if (c.hitBy.includes(ex.id)) continue
    const size = c.boss ? 36 : 18
    const dx = (c.x - x) / (c.boss ? 1.6 : 1.2)
    if (Math.hypot(dx, c.y - y) > r + size * 0.6) continue
    c.hitBy.push(ex.id)
    c.hp -= direct && c.boss ? 2 : 1
    c.hitAt = s.now
    beep(sfx.hit)
    if (c.hp > 0) continue
    s.crafts.splice(s.crafts.indexOf(c), 1)
    boom = true
    if (c.boss) {
      const pts = 500 * s.wave
      s.score += pts
      addPopup(s, c.x, c.y + 30, `MOTHERSHIP DOWN +${pts}`, '#7dffb2')
      for (let i = 0; i < 5; i++) {
        addExplosion(s, c.x + (Math.random() - 0.5) * 70, c.y + (Math.random() - 0.5) * 24, 30, false)
      }
      s.flash = 6
      s.crates.push({ kind: 'ammo', x: c.x, baseX: c.x, y: c.y, t: 0 })
    } else {
      award(s, 80 * s.wave, ex.chain, c.x, c.y)
      addExplosion(s, c.x, c.y, 26, true, ex.chain)
    }
  }
  for (const cr of [...s.crates]) {
    if (Math.hypot(cr.x - x, cr.y - y) > r + 12) continue
    s.crates.splice(s.crates.indexOf(cr), 1)
    collectCrate(s, cr, beep)
  }
  if (boom) beep(sfx.boom)
}

export function MissileGame({ onBack }: { onBack: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // In development, ?missileWave=N starts at wave N for testing; ignored in the live build.
  const state = useRef<Snap>(
    createGame(import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('missileWave')) || 1 : 1),
  )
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
    state.current = createGame(1)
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
      if (!s.waveActive && s.waveSpawned >= s.waveTotal && s.enemies.length === 0) {
        s.waveActive = true
      }
      const idx = nearestBattery(s, canvasX, canvasY)
      if (idx < 0) {
        beep(sfx.warn)
        return
      }
      const bat = s.batteries[idx]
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
        chain: ++s.chainSeq,
      })
    },
    [beep],
  )

  const startNextWave = useCallback(
    (beepFn: (fn: () => void) => void) => {
      const s = state.current
      const survived = aliveCities(s).length
      s.score += survived * 100 * s.wave
      if (survived > 0) beepFn(sfx.life)
      s.wave += 1
      beepFn(sfx.level)
      const maxAmmo = waveAmmo(s.wave)
      for (const b of s.batteries) {
        b.ammo = maxAmmo
        b.maxAmmo = maxAmmo
        b.damage = 0
        b.lost = 0
      }
      s.waveTotal = waveMissileCount(s.wave)
      s.waveSpawned = 0
      s.waveActive = false
      s.spawnAcc = 0
      s.spawnInterval = waveSpawnInterval(s.wave)
      s.waveClearTimer = 0
      setupWaveExtras(s)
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
          // spawn wave
          if (s.waveSpawned < s.waveTotal) {
            s.spawnAcc += dt
            while (s.spawnAcc >= s.spawnInterval && s.waveSpawned < s.waveTotal) {
              s.spawnAcc -= s.spawnInterval
              spawnEnemy(s)
              s.waveSpawned += 1
              if (s.waveSpawned === s.waveTotal) s.waveActive = true
            }
          }

          // bombers, the boss and supply drops
          const lull = s.waveSpawned >= s.waveTotal && s.enemies.length === 0
          if (s.bombersLeft > 0) {
            s.bomberTimer -= lull ? dt * 4 : dt
            if (s.bomberTimer <= 0) {
              spawnBomber(s)
              s.bombersLeft -= 1
              s.bomberTimer = 3500 + Math.random() * 4500
            }
          }
          if (s.bossLeft > 0) {
            s.bossTimer -= dt
            if (s.bossTimer <= 0) {
              spawnBoss(s)
              s.bossLeft = 0
              beep(sfx.warn)
            }
          }
          if (s.cratesLeft > 0 && !lull) {
            s.crateTimer -= dt
            if (s.crateTimer <= 0) {
              spawnCrate(s)
              s.cratesLeft -= 1
              s.crateTimer = 6000 + Math.random() * 5000
            }
          }
          for (const c of s.crafts) {
            c.x += c.vx * (dt / 16)
            if (c.boss && !c.leaving) {
              if (c.x > W - 80 && c.vx > 0) c.vx = -Math.abs(c.vx)
              if (c.x < 80 && c.vx < 0 && c.shots > 0) c.vx = Math.abs(c.vx)
            }
            c.fireTimer -= dt
            if (c.fireTimer <= 0 && c.shots < c.maxShots && c.x > 30 && c.x < W - 30) {
              c.shots += 1
              if (c.boss) {
                const n = s.wave >= 10 ? 4 : 3
                for (let i = 0; i < n; i++) spawnEnemy(s, c.x + (i - (n - 1) / 2) * 18, c.y + 18, undefined, 'missile')
                c.fireTimer = Math.max(1500, 2700 - s.wave * 40)
                if (c.shots >= c.maxShots) {
                  c.leaving = true
                  c.vx = (c.x < W / 2 ? -1 : 1) * Math.abs(c.vx) * 1.6
                }
              } else {
                spawnEnemy(s, c.x, c.y + 8, undefined, 'missile')
                c.fireTimer = 1000 + Math.random() * 600
              }
            }
          }
          for (const c of s.crafts) {
            if (c.x < -120 || c.x > W + 120) {
              if (c.boss) addPopup(s, W / 2, 120, 'MOTHERSHIP ESCAPED', '#ff9a7a')
              c.hp = -999
            }
          }
          s.crafts = s.crafts.filter((c) => c.hp !== -999)
          for (const cr of s.crates) {
            cr.t += dt / 1000
            cr.y += 0.42 * (dt / 16)
            cr.x = cr.baseX + Math.sin(cr.t * 1.6) * 16
          }
          s.crates = s.crates.filter((cr) => cr.y < GROUND_Y - 8)

          // interceptors
          for (const ic of s.interceptors) {
            ic.x += ic.vx * (dt / 16)
            ic.y += ic.vy * (dt / 16)
            const dist = Math.hypot(ic.tx - ic.x, ic.ty - ic.y)
            if (dist < INTERCEPTOR_SPEED * (dt / 16) + 2) {
              const ex = addExplosion(s, ic.tx, ic.ty, EXPLOSION_MAX_R, true, ic.chain)
              hitInRadius(s, ic.tx, ic.ty, IMPACT_KILL_R, ex, true, beep)
              ic.x = ic.tx
              ic.y = ic.ty - 999
            }
          }
          s.interceptors = s.interceptors.filter((ic) => ic.y > -100)

          // explosions expand & chain-destroy
          for (const ex of [...s.explosions]) {
            ex.life -= dt / 16
            ex.r = ex.maxR * (1 - Math.max(0, ex.life / ex.maxLife) ** 1.6)
            if (ex.hot && ex.r > 8) {
              hitInRadius(s, ex.x, ex.y, ex.r * BLAST_KILL_FRACTION, ex, false, beep)
            }
          }
          s.explosions = s.explosions.filter((ex) => ex.life > 0)

          // enemy missiles
          for (const e of s.enemies) {
            e.trail.push({ x: e.x, y: e.y })
            if (e.trail.length > 14) e.trail.shift()
            e.bx += e.vx * (dt / 16)
            e.by += e.vy * (dt / 16)
            if (e.kind === 'zigzag') {
              e.phase += dt * 0.0045
              const len = Math.hypot(e.vx, e.vy) || 1
              // swerve less near the ground so it still lands on its target
              const off = Math.sin(e.phase) * e.amp * Math.min(1, Math.max(0, (e.ty - e.by) / 90))
              e.x = e.bx + (-e.vy / len) * off
              e.y = e.by + (e.vx / len) * off
            } else {
              e.x = e.bx
              e.y = e.by
            }

            if (e.by >= e.ty - 4) {
              // hit ground target: a battery first, then a city
              const bat = s.batteries.find((b) => Math.abs(e.x - b.x) < BATTERY_HIT_HALF_W)
              if (bat) {
                damageBattery(bat, now)
                addExplosion(s, bat.x, GROUND_Y - 16, 34, false)
                beep(sfx.die)
                s.flash = 8
                e.y = e.by = H + 50
                continue
              }
              for (const c of s.cities) {
                if (!c.alive) continue
                const cx = c.x + c.w / 2
                if (Math.abs(e.x - cx) < c.w * 0.6 + 8) {
                  if (c.shield) {
                    c.shield = false
                    addExplosion(s, cx, GROUND_Y - 34, 30, false)
                    addPopup(s, cx, GROUND_Y - 60, 'SHIELD HELD', '#8fd3ff')
                    beep(sfx.hit)
                    break
                  }
                  c.alive = false
                  addExplosion(s, cx, GROUND_Y - 12, 38, false)
                  beep(sfx.die)
                  s.flash = 12
                  s.lastCityHit = now
                  if (aliveCities(s).length === 0) gameOver(beep)
                  break
                }
              }
              e.y = e.by = H + 50
            }
          }
          s.enemies = s.enemies.filter((e) => e.y < H + 40)

          // wave clear
          if (
            s.waveActive &&
            s.waveSpawned >= s.waveTotal &&
            s.enemies.length === 0 &&
            s.crafts.length === 0 &&
            s.bombersLeft === 0 &&
            s.bossLeft === 0 &&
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
        for (const pu of s.popups) {
          pu.life -= dt
          pu.y -= dt * 0.025
        }
        s.popups = s.popups.filter((pu) => pu.life > 0)
        if (s.banner && s.started) {
          s.banner.life -= dt
          if (s.banner.life <= 0) s.banner = null
        }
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

              if (c.shield) {
                const pulse = 0.45 + Math.sin(now * 0.004) * 0.15
                ctx.strokeStyle = `rgba(140,210,255,${pulse})`
                ctx.fillStyle = 'rgba(120,200,255,0.08)'
                ctx.lineWidth = 2
                ctx.beginPath()
                ctx.ellipse(bx + c.w / 2, GROUND_Y, c.w * 0.62, bh + 12, 0, Math.PI, 0)
                ctx.fill()
                ctx.stroke()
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

          // supply crates on parachutes
          for (const cr of s.crates) drawCrate(ctx, cr)

          // bombers and the mothership
          for (const c of s.crafts) drawCraft(ctx, c, now)

          // enemy missiles (sprite + exhaust)
          for (const e of s.enemies) {
            const trailRgb = e.kind === 'zigzag' ? '210,120,255' : e.kind === 'armored' ? '255,210,90' : '255,140,60'
            for (let i = 1; i < e.trail.length; i++) {
              const t = e.trail[i]
              const prev = e.trail[i - 1]
              const a = (i / e.trail.length) * 0.7
              ctx.strokeStyle = `rgba(${trailRgb},${a})`
              ctx.lineWidth = 2.5
              ctx.beginPath()
              ctx.moveTo(prev.x, prev.y)
              ctx.lineTo(t.x, t.y)
              ctx.stroke()
            }
            // exhaust flare
            const ang = Math.atan2(e.vy, e.vx)
            ctx.fillStyle = `rgba(255,200,80,${0.45 + Math.random() * 0.35})`
            ctx.beginPath()
            ctx.arc(e.x - Math.cos(ang) * 10, e.y - Math.sin(ang) * 10, 3 + Math.random() * 2, 0, Math.PI * 2)
            ctx.fill()
            drawEnemyMissile(ctx, e.x, e.y, ang, missileImg.current)
            if (e.kind === 'armored') {
              const flash = now - e.hitAt < 160
              ctx.strokeStyle = flash ? '#ffffff' : e.hp > 1 ? 'rgba(255,210,90,0.9)' : 'rgba(255,90,60,0.9)'
              ctx.lineWidth = 2
              ctx.setLineDash(e.hp > 1 ? [] : [3, 3])
              ctx.beginPath()
              ctx.arc(e.x, e.y, 11, 0, Math.PI * 2)
              ctx.stroke()
              ctx.setLineDash([])
            } else if (e.kind === 'zigzag') {
              ctx.fillStyle = 'rgba(210,120,255,0.35)'
              ctx.beginPath()
              ctx.arc(e.x, e.y, 9, 0, Math.PI * 2)
              ctx.fill()
            }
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

          // score popups
          ctx.textAlign = 'center'
          ctx.font = '700 11px IBM Plex Mono, monospace'
          for (const pu of s.popups) {
            ctx.globalAlpha = Math.min(1, pu.life / 400)
            ctx.fillStyle = pu.color
            ctx.fillText(pu.text, pu.x, pu.y)
          }
          ctx.globalAlpha = 1
          ctx.textAlign = 'start'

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
          if (s.waveActive && s.waveSpawned >= s.waveTotal && s.enemies.length === 0) {
            ctx.fillStyle = '#7dffb2'
            ctx.fillText('WAVE CLEAR', 430, 18)
          } else {
            ctx.fillStyle = '#8899aa'
            ctx.fillText(`INBOUND ${inbound(s)}`, 430, 18)
          }
          if (s.wave % 5 === 0) {
            ctx.fillStyle = '#ff9a7a'
            ctx.fillText('BOSS WAVE', 600, 18)
          }

          if (s.banner && s.started && !s.over) {
            const b = s.banner
            const a = Math.min(1, b.life / 500, (3400 - b.life) / 300 + 0.2)
            ctx.globalAlpha = Math.max(0, a)
            ctx.fillStyle = 'rgba(8,12,24,0.72)'
            ctx.fillRect(0, 150, W, 62)
            ctx.textAlign = 'center'
            ctx.fillStyle = '#ffd27a'
            ctx.font = '700 18px IBM Plex Mono, monospace'
            ctx.fillText(b.title, W / 2, 176)
            ctx.fillStyle = '#c9d4e2'
            ctx.font = '500 13px Barlow, sans-serif'
            ctx.fillText(b.sub, W / 2, 198)
            ctx.textAlign = 'start'
            ctx.globalAlpha = 1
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
            ctx.fillText('Bombers, supply drops, zigzags, armor and a mothership join as waves climb', W / 2, H / 2 + 18)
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
            <em>Inbound</em> {inbound(s)}
          </span>
        </>
      }
      controls={
        <>
          <span>Click / tap to fire nearest battery</span>
          <span>Bombers from wave 3, supply drops from 4, a mothership every 5th wave</span>
          <span>One blast, several kills: chain multiplier</span>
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

  // missiles left in this battery, on the ground strip below it
  ctx.textAlign = 'center'
  ctx.fillStyle = b.ammo <= 0 ? 'rgba(255,80,60,0.9)' : b.ammo <= 3 ? '#ffb43c' : '#e8f1ff'
  ctx.font = '700 17px IBM Plex Mono, monospace'
  ctx.fillText(String(b.ammo), bx, by + 22)
  ctx.fillStyle = 'rgba(200,215,235,0.6)'
  ctx.font = '600 8px IBM Plex Mono, monospace'
  ctx.fillText(b.ammo === 1 ? 'MISSILE' : 'MISSILES', bx, by + 34)
  ctx.textAlign = 'start'

  if (b.damage > 0) drawBatteryDamage(ctx, b, now)

  if (b.ammo <= 0) {
    ctx.fillStyle = 'rgba(255,80,60,0.75)'
    ctx.font = '700 8px IBM Plex Mono, monospace'
    ctx.textAlign = 'center'
    ctx.fillText('EMPTY', bx, by - 42)
    ctx.textAlign = 'start'
  }
}

function drawBatteryDamage(ctx: CanvasRenderingContext2D, b: Battery, now: number) {
  const bx = b.x
  const by = GROUND_Y
  const level = Math.min(3, b.damage)

  // scorch over the bunker
  ctx.fillStyle = `rgba(10,8,6,${0.28 + level * 0.14})`
  roundRect(ctx, bx - 18, by - 32, 36, 22, 4)
  ctx.fill()

  // cracks
  ctx.strokeStyle = 'rgba(255,120,60,0.85)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(bx - 12, by - 30)
  ctx.lineTo(bx - 6, by - 22)
  ctx.lineTo(bx - 9, by - 14)
  if (level >= 2) {
    ctx.moveTo(bx + 10, by - 31)
    ctx.lineTo(bx + 4, by - 20)
    ctx.lineTo(bx + 9, by - 12)
  }
  ctx.stroke()

  // smoke rising from the bunker
  for (let i = 0; i < 2 + level * 2; i++) {
    const t = ((now * 0.0006 + i * 0.37) % 1 + 1) % 1
    const sx = bx - 6 + ((i * 7) % 14) + Math.sin(now * 0.002 + i) * 4
    const sy = by - 34 - t * 34
    ctx.fillStyle = `rgba(120,120,130,${0.35 * (1 - t)})`
    ctx.beginPath()
    ctx.arc(sx, sy, 3 + t * 6, 0, Math.PI * 2)
    ctx.fill()
  }

  // flicker of fire for heavy damage
  if (level >= 2) {
    ctx.fillStyle = `rgba(255,${140 + Math.floor(Math.sin(now * 0.03) * 40)},40,0.8)`
    ctx.beginPath()
    ctx.arc(bx - 4, by - 31, 2.5 + Math.sin(now * 0.05) * 1, 0, Math.PI * 2)
    ctx.fill()
  }

  // "-N MISSILES" readout for 1.6 s after a hit
  const since = now - b.hitAt
  if (b.lost > 0 && since < 1600) {
    const a = 1 - since / 1600
    ctx.textAlign = 'center'
    ctx.fillStyle = `rgba(255,90,60,${a})`
    ctx.font = '700 11px IBM Plex Mono, monospace'
    ctx.fillText(`-${b.lost} MISSILES`, bx, by - 50 - (1 - a) * 14)
    ctx.textAlign = 'start'
  }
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

function inbound(s: Snap): number {
  return Math.max(0, s.waveTotal - s.waveSpawned) + s.enemies.length + s.crafts.length + s.bombersLeft + s.bossLeft
}

function drawCrate(ctx: CanvasRenderingContext2D, cr: Crate) {
  const color = cr.kind === 'ammo' ? '#ffd27a' : cr.kind === 'shield' ? '#8fd3ff' : '#7dffb2'
  ctx.save()
  // parachute
  ctx.strokeStyle = 'rgba(230,236,245,0.55)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(cr.x - 16, cr.y - 22)
  ctx.lineTo(cr.x - 7, cr.y - 6)
  ctx.moveTo(cr.x + 16, cr.y - 22)
  ctx.lineTo(cr.x + 7, cr.y - 6)
  ctx.moveTo(cr.x, cr.y - 30)
  ctx.lineTo(cr.x, cr.y - 6)
  ctx.stroke()
  ctx.fillStyle = 'rgba(235,240,248,0.85)'
  ctx.beginPath()
  ctx.arc(cr.x, cr.y - 22, 17, Math.PI, 0)
  ctx.closePath()
  ctx.fill()
  // crate
  ctx.fillStyle = '#5a4630'
  ctx.fillRect(cr.x - 9, cr.y - 7, 18, 14)
  ctx.fillStyle = color
  ctx.fillRect(cr.x - 9, cr.y - 2, 18, 4)
  ctx.font = '700 9px IBM Plex Mono, monospace'
  ctx.textAlign = 'center'
  ctx.fillText(cr.kind === 'ammo' ? 'AMMO' : cr.kind === 'shield' ? 'SHIELD' : 'CITY', cr.x, cr.y + 18)
  ctx.restore()
}

function drawCraft(ctx: CanvasRenderingContext2D, c: Craft, now: number) {
  const flash = now - c.hitAt < 140
  ctx.save()
  ctx.translate(c.x, c.y)
  if (c.boss) {
    // mothership: saucer, dome, running lights, health bar
    ctx.fillStyle = 'rgba(255,90,60,0.12)'
    ctx.beginPath()
    ctx.ellipse(0, 6, 70, 22, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = flash ? '#ffffff' : '#56607a'
    ctx.beginPath()
    ctx.ellipse(0, 0, 56, 14, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = flash ? '#ffffff' : '#8a95b0'
    ctx.beginPath()
    ctx.ellipse(0, -8, 22, 12, 0, Math.PI, 0)
    ctx.fill()
    for (let i = -4; i <= 4; i++) {
      const on = Math.floor(now / 160 + i) % 3 === 0
      ctx.fillStyle = on ? '#ff6a40' : '#ffd27a'
      ctx.beginPath()
      ctx.arc(i * 11, 4, 2, 0, Math.PI * 2)
      ctx.fill()
    }
    const frac = Math.max(0, c.hp / c.maxHp)
    ctx.fillStyle = 'rgba(0,0,0,0.5)'
    ctx.fillRect(-40, -32, 80, 5)
    ctx.fillStyle = frac > 0.5 ? '#7dffb2' : frac > 0.25 ? '#ffd27a' : '#ff6a40'
    ctx.fillRect(-40, -32, 80 * frac, 5)
  } else {
    // bomber, facing its direction of travel
    if (c.vx < 0) ctx.scale(-1, 1)
    ctx.fillStyle = flash ? '#ffffff' : '#7a8497'
    ctx.beginPath()
    ctx.ellipse(0, 0, 20, 5, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = flash ? '#ffffff' : '#5d6678'
    ctx.beginPath()
    ctx.moveTo(4, -1)
    ctx.lineTo(-8, -15)
    ctx.lineTo(-13, -15)
    ctx.lineTo(-5, 0)
    ctx.lineTo(-13, 14)
    ctx.lineTo(-8, 14)
    ctx.lineTo(4, 1)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(-14, 0)
    ctx.lineTo(-21, -8)
    ctx.lineTo(-18, 0)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = Math.floor(now / 300) % 2 ? '#ff4030' : '#66ff99'
    ctx.beginPath()
    ctx.arc(-10, -14, 1.6, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}
