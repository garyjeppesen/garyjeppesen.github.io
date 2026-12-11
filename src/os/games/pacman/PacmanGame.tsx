import { useCallback, useEffect, useRef, useState } from 'react'
import { GameShell } from '../GameShell'
import { formatScore, getHighScore } from '../scores'
import { sfx, unlockAudio } from '../sfx'

/**
 * Maze legend:
 * # wall  . pellet  o power  - empty path  = ghost door  G ghost spawn  P player
 */
const MAZE_RAW = [
  '############################',
  '#............##............#',
  '#.####.#####.##.#####.####.#',
  '#o####.#####.##.#####.####o#',
  '#.####.#####.##.#####.####.#',
  '#..........................#',
  '#.####.##.########.##.####.#',
  '#.####.##.########.##.####.#',
  '#......##....##....##......#',
  '######.##### ## #####.######',
  '     #.##### ## #####.#     ',
  '     #.##          ##.#     ',
  '     #.## ###==### ##.#     ',
  '######.## #GGGGGG# ##.######',
  '------.## #GGGGGG# ##.------',
  '######.## #GGGGGG# ##.######',
  '     #.## ######## ##.#     ',
  '     #.##          ##.#     ',
  '     #.## ######## ##.#     ',
  '######.## ######## ##.######',
  '#............##............#',
  '#.####.#####.##.#####.####.#',
  '#.####.#####.##.#####.####.#',
  '#o..##.......P........##..o#',
  '###.##.##.########.##.##.###',
  '###.##.##.########.##.##.###',
  '#......##....##....##......#',
  '#.##########.##.##########.#',
  '#.##########.##.##########.#',
  '#..........................#',
  '############################',
]

const ROWS = MAZE_RAW.length
const COLS = MAZE_RAW[0].length
const CELL = 16
const W = COLS * CELL
const H = ROWS * CELL

type Dir = { x: number; y: number }
type Pt = { x: number; y: number }

const DIRS: Dir[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
]
const UP = { x: 0, y: -1 }
const DOWN = { x: 0, y: 1 }
const LEFT = { x: -1, y: 0 }
const RIGHT = { x: 1, y: 0 }

type GhostName = 'blinky' | 'pinky' | 'inky' | 'clyde'
type GhostMode = 'scatter' | 'chase' | 'frightened' | 'eaten'

type Ghost = {
  name: GhostName
  x: number
  y: number
  dir: Dir
  mode: GhostMode
  home: Pt
  color: string
  released: boolean
  moveAcc: number
}

type Snap = {
  walls: boolean[][]
  pellets: boolean[][]
  powers: boolean[][]
  door: boolean[][]
  pac: Pt
  pacDir: Dir
  nextDir: Dir
  ghosts: Ghost[]
  score: number
  lives: number
  level: number
  pelletsLeft: number
  frightLeft: number
  eatStreak: number
  modePhase: number
  modeTimer: number
  over: boolean
  paused: boolean
  muted: boolean
  started: boolean
  dying: number
  mouth: number
  readyTimer: number
}

function parseMaze() {
  const walls: boolean[][] = []
  const pellets: boolean[][] = []
  const powers: boolean[][] = []
  const door: boolean[][] = []
  let pac = { x: 14, y: 23 }
  const ghostSpawns: Pt[] = []
  let pelletsLeft = 0

  for (let y = 0; y < ROWS; y++) {
    walls[y] = []
    pellets[y] = []
    powers[y] = []
    door[y] = []
    const row = MAZE_RAW[y]
    for (let x = 0; x < COLS; x++) {
      const ch = row[x] ?? '#'
      walls[y][x] = ch === '#'
      door[y][x] = ch === '='
      pellets[y][x] = ch === '.'
      powers[y][x] = ch === 'o'
      if (ch === '.' || ch === 'o') pelletsLeft += 1
      if (ch === 'P') pac = { x, y }
      if (ch === 'G') ghostSpawns.push({ x, y })
    }
  }
  return { walls, pellets, powers, door, pac, ghostSpawns, pelletsLeft }
}

function cloneGrid(g: boolean[][]): boolean[][] {
  return g.map((row) => row.slice())
}

function createGhosts(spawns: Pt[]): Ghost[] {
  const homes: Record<GhostName, Pt> = {
    blinky: { x: COLS - 2, y: 1 },
    pinky: { x: 1, y: 1 },
    inky: { x: COLS - 2, y: ROWS - 2 },
    clyde: { x: 1, y: ROWS - 2 },
  }
  const colors: Record<GhostName, string> = {
    blinky: '#ff4b4b',
    pinky: '#ff9ad5',
    inky: '#4ad2ff',
    clyde: '#ffb347',
  }
  const names: GhostName[] = ['blinky', 'pinky', 'inky', 'clyde']
  return names.map((name, i) => {
    const spawn = spawns[Math.min(i, spawns.length - 1)] ?? { x: 13 + i, y: 14 }
    return {
      name,
      x: spawn.x,
      y: spawn.y,
      dir: LEFT,
      mode: 'scatter',
      home: homes[name],
      color: colors[name],
      released: name === 'blinky',
      moveAcc: 0,
    }
  })
}

function createSnap(level = 1): Snap {
  const m = parseMaze()
  return {
    walls: m.walls,
    pellets: cloneGrid(m.pellets),
    powers: cloneGrid(m.powers),
    door: m.door,
    pac: { ...m.pac },
    pacDir: LEFT,
    nextDir: LEFT,
    ghosts: createGhosts(m.ghostSpawns),
    score: 0,
    lives: 3,
    level,
    pelletsLeft: m.pelletsLeft,
    frightLeft: 0,
    eatStreak: 0,
    modePhase: 0,
    modeTimer: 7,
    over: false,
    paused: false,
    muted: false,
    started: false,
    dying: 0,
    mouth: 0,
    readyTimer: 1.6,
  }
}

function wrapX(x: number): number {
  if (x < 0) return COLS - 1
  if (x >= COLS) return 0
  return x
}

function isWall(s: Snap, x: number, y: number, allowDoor = false): boolean {
  if (y < 0 || y >= ROWS) return true
  const wx = wrapX(x)
  if (s.walls[y][wx]) return true
  if (s.door[y][wx] && !allowDoor) return true
  return false
}

function canMove(s: Snap, x: number, y: number, dir: Dir, allowDoor = false): boolean {
  return !isWall(s, x + dir.x, y + dir.y, allowDoor)
}

function opposite(a: Dir, b: Dir): boolean {
  return a.x === -b.x && a.y === -b.y
}

function equalDir(a: Dir, b: Dir): boolean {
  return a.x === b.x && a.y === b.y
}

function tileAhead(p: Pt, dir: Dir, n: number): Pt {
  return { x: wrapX(p.x + dir.x * n), y: p.y + dir.y * n }
}

function ghostTarget(s: Snap, g: Ghost, blinky: Ghost): Pt {
  if (g.mode === 'eaten') return { x: 13, y: 14 }
  if (g.mode === 'frightened') {
    return {
      x: Math.floor(Math.random() * COLS),
      y: Math.floor(Math.random() * ROWS),
    }
  }
  if (g.mode === 'scatter') return g.home

  const pac = s.pac
  const dir = s.pacDir
  switch (g.name) {
    case 'blinky':
      return { ...pac }
    case 'pinky':
      return tileAhead(pac, dir, 4)
    case 'inky': {
      const pivot = tileAhead(pac, dir, 2)
      return {
        x: wrapX(pivot.x + (pivot.x - blinky.x)),
        y: pivot.y + (pivot.y - blinky.y),
      }
    }
    case 'clyde': {
      const d = Math.hypot(g.x - pac.x, g.y - pac.y)
      return d < 8 ? g.home : { ...pac }
    }
  }
}

function pickGhostDir(s: Snap, g: Ghost, target: Pt): Dir {
  const allowDoor = g.mode === 'eaten' || !g.released
  const options = DIRS.filter((d) => {
    if (opposite(d, g.dir) && g.mode !== 'frightened') return false
    return canMove(s, g.x, g.y, d, allowDoor)
  })
  if (options.length === 0) {
    const back = DIRS.find((d) => opposite(d, g.dir) && canMove(s, g.x, g.y, d, allowDoor))
    return back ?? g.dir
  }
  if (g.mode === 'frightened') {
    return options[Math.floor(Math.random() * options.length)]
  }
  let best = options[0]
  let bestD = Infinity
  for (const d of options) {
    const nx = wrapX(g.x + d.x)
    const ny = g.y + d.y
    const dist = (nx - target.x) ** 2 + (ny - target.y) ** 2
    if (dist < bestD) {
      bestD = dist
      best = d
    }
  }
  return best
}

function pacSpeed(level: number): number {
  return Math.max(0.085, 0.13 - (level - 1) * 0.006)
}

function ghostSpeed(s: Snap, g: Ghost): number {
  if (g.mode === 'eaten') return 0.22
  if (g.mode === 'frightened') return 0.07
  return Math.min(0.16, 0.1 + (s.level - 1) * 0.008)
}

function releaseGhosts(s: Snap) {
  const order: GhostName[] = ['blinky', 'pinky', 'inky', 'clyde']
  const eaten = Math.max(0, parseMaze().pelletsLeft - s.pelletsLeft)
  const thresholds = [0, 0, 30, 60]
  for (let i = 0; i < order.length; i++) {
    const g = s.ghosts.find((x) => x.name === order[i])!
    if (!g.released && eaten >= thresholds[i]) {
      g.released = true
      g.y = 11
      g.x = 13 + (i % 2)
      g.dir = LEFT
    }
  }
}

export function PacmanGame({ onBack }: { onBack: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const state = useRef(createSnap())
  const [, bump] = useState(0)
  const refresh = () => bump((n) => n + 1)
  const [hi, setHi] = useState(() => getHighScore('pacman'))
  const acc = useRef({ pac: 0 })

  const beep = useCallback((fn: () => void) => {
    if (!state.current.muted) fn()
  }, [])

  const restart = useCallback(() => {
    state.current = createSnap(1)
    state.current.started = true
    unlockAudio()
    acc.current = { pac: 0 }
    refresh()
  }, [])

  const togglePause = useCallback(() => {
    const s = state.current
    if (s.over || s.dying > 0) return
    s.paused = !s.paused
    refresh()
  }, [])

  const killPac = useCallback(() => {
    const s = state.current
    if (s.dying > 0 || s.over) return
    s.dying = 1.4
    s.frightLeft = 0
    beep(sfx.die)
    refresh()
  }, [beep])

  const resetPositions = useCallback(() => {
    const m = parseMaze()
    const s = state.current
    s.pac = { ...m.pac }
    s.pacDir = LEFT
    s.nextDir = LEFT
    s.ghosts = createGhosts(m.ghostSpawns)
    s.frightLeft = 0
    s.eatStreak = 0
    s.modePhase = 0
    s.modeTimer = 7
    s.readyTimer = 1.4
    acc.current = { pac: 0 }
  }, [])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.type !== 'keydown') return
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
      let nd: Dir | null = null
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') nd = LEFT
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') nd = RIGHT
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') nd = UP
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') nd = DOWN
      if (!nd) return
      e.preventDefault()
      if (!s.started) {
        s.started = true
        unlockAudio()
      }
      if (s.paused || s.over || s.dying > 0) return
      s.nextDir = nd
      if (canMove(s, s.pac.x, s.pac.y, nd) && (opposite(nd, s.pacDir) || equalDir(nd, s.pacDir))) {
        s.pacDir = nd
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [restart, togglePause])

  useEffect(() => {
    let raf = 0
    let last = performance.now()

    function loop(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const s = state.current

      if (s.started && !s.paused && !s.over) {
        if (s.dying > 0) {
          s.dying -= dt
          if (s.dying <= 0) {
            s.lives -= 1
            if (s.lives <= 0) {
              s.over = true
              setHi((h) => Math.max(h, s.score))
            } else {
              resetPositions()
            }
            refresh()
          }
        } else if (s.readyTimer > 0) {
          s.readyTimer -= dt
        } else {
          // global scatter/chase
          if (s.frightLeft <= 0) {
            s.modeTimer -= dt
            if (s.modeTimer <= 0) {
              s.modePhase += 1
              const chase = s.modePhase % 2 === 1
              s.modeTimer = chase ? 20 : 7
              for (const g of s.ghosts) {
                if (g.mode === 'scatter' || g.mode === 'chase') {
                  g.mode = chase ? 'chase' : 'scatter'
                  g.dir = { x: -g.dir.x, y: -g.dir.y }
                }
              }
            }
          } else {
            s.frightLeft -= dt
            if (s.frightLeft <= 0) {
              s.eatStreak = 0
              for (const g of s.ghosts) {
                if (g.mode === 'frightened') g.mode = s.modePhase % 2 === 1 ? 'chase' : 'scatter'
              }
            }
          }

          releaseGhosts(s)
          s.mouth += dt * 10

          // pac movement (tile-based with accumulator)
          acc.current.pac += dt
          const pStep = pacSpeed(s.level)
          while (acc.current.pac >= pStep) {
            acc.current.pac -= pStep
            if (canMove(s, s.pac.x, s.pac.y, s.nextDir)) s.pacDir = s.nextDir
            if (canMove(s, s.pac.x, s.pac.y, s.pacDir)) {
              s.pac.x = wrapX(s.pac.x + s.pacDir.x)
              s.pac.y += s.pacDir.y
            }

            const { x, y } = s.pac
            if (s.pellets[y]?.[x]) {
              s.pellets[y][x] = false
              s.pelletsLeft -= 1
              s.score += 10
              setHi((h) => Math.max(h, s.score))
              beep(sfx.eat)
            }
            if (s.powers[y]?.[x]) {
              s.powers[y][x] = false
              s.pelletsLeft -= 1
              s.score += 50
              setHi((h) => Math.max(h, s.score))
              s.frightLeft = Math.max(4, 7 - s.level * 0.35)
              s.eatStreak = 0
              beep(sfx.power)
              for (const g of s.ghosts) {
                if (g.mode !== 'eaten') {
                  g.mode = 'frightened'
                  g.dir = { x: -g.dir.x, y: -g.dir.y }
                }
              }
            }

            if (s.pelletsLeft <= 0) {
              const keepScore = s.score
              const keepLives = s.lives
              const next = createSnap(s.level + 1)
              next.score = keepScore
              next.lives = keepLives
              next.started = true
              next.readyTimer = 2
              state.current = next
              beep(sfx.level)
              refresh()
              break
            }
          }

          // ghosts
          const blinky = s.ghosts.find((g) => g.name === 'blinky')!
          for (const g of s.ghosts) {
            if (!g.released && g.mode !== 'eaten') {
              g.y = 14 + Math.sin(now / 220 + g.name.length) * 0.15
              continue
            }
            g.moveAcc += ghostSpeed(s, g) * dt * 60
            while (g.moveAcc >= 1) {
              g.moveAcc -= 1
              const target = ghostTarget(s, g, blinky)
              g.dir = pickGhostDir(s, g, target)
              const allowDoor = g.mode === 'eaten'
              if (canMove(s, Math.round(g.x), Math.round(g.y), g.dir, allowDoor)) {
                g.x = wrapX(Math.round(g.x) + g.dir.x)
                g.y = Math.round(g.y) + g.dir.y
              }
              if (g.mode === 'eaten' && g.x >= 12 && g.x <= 15 && g.y >= 13 && g.y <= 15) {
                g.mode =
                  s.frightLeft > 0 ? 'frightened' : s.modePhase % 2 === 1 ? 'chase' : 'scatter'
                g.released = true
                g.y = 11
              }
            }
          }

          // collisions
          for (const g of s.ghosts) {
            if (!g.released && g.mode !== 'eaten') continue
            if (Math.abs(g.x - s.pac.x) < 0.65 && Math.abs(Math.round(g.y) - s.pac.y) < 0.65) {
              if (g.mode === 'frightened') {
                g.mode = 'eaten'
                s.eatStreak += 1
                const pts = 200 * 2 ** (s.eatStreak - 1)
                s.score += pts
                setHi((h) => Math.max(h, s.score))
                beep(sfx.bonus)
              } else if (g.mode !== 'eaten') {
                killPac()
              }
            }
          }
        }
      }

      const canvas = canvasRef.current
      if (canvas) {
        const ctx = canvas.getContext('2d')
        if (ctx) draw(ctx, s, now)
      }
      raf = requestAnimationFrame(loop)
    }

    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [beep, killPac, resetPositions])

  const s = state.current
  return (
    <GameShell
      title="Pac-Maze"
      gameId="pacman"
      cabinetTag="Pac-Maze"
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
            <em>Level</em> {s.level}
          </span>
          <span>
            <em>Dots</em> {s.pelletsLeft}
          </span>
        </>
      }
      controls={
        <>
          <span>Arrows / WASD</span>
          <span>Power pellets scare ghosts</span>
          <span>P pause · R restart</span>
        </>
      }
    >
      <canvas ref={canvasRef} width={W} height={H} className="arcade-canvas" tabIndex={0} />
    </GameShell>
  )
}

function draw(ctx: CanvasRenderingContext2D, s: Snap, now: number) {
  ctx.fillStyle = '#05060a'
  ctx.fillRect(0, 0, W, H)

  // walls
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!s.walls[y][x]) continue
      const px = x * CELL
      const py = y * CELL
      ctx.strokeStyle = '#1a4dff'
      ctx.lineWidth = 2
      ctx.strokeRect(px + 1.5, py + 1.5, CELL - 3, CELL - 3)
      ctx.fillStyle = '#0a1230'
      ctx.fillRect(px + 3, py + 3, CELL - 6, CELL - 6)
    }
  }

  // ghost door
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!s.door[y][x]) continue
      ctx.fillStyle = '#ffb4d9'
      ctx.fillRect(x * CELL + 2, y * CELL + CELL / 2 - 1, CELL - 4, 2)
    }
  }

  // pellets
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const cx = x * CELL + CELL / 2
      const cy = y * CELL + CELL / 2
      if (s.pellets[y][x]) {
        ctx.fillStyle = '#f2d9a0'
        ctx.beginPath()
        ctx.arc(cx, cy, 2.2, 0, Math.PI * 2)
        ctx.fill()
      }
      if (s.powers[y][x]) {
        const pulse = 4.5 + Math.sin(now * 0.01) * 1.2
        ctx.fillStyle = '#f2d9a0'
        ctx.beginPath()
        ctx.arc(cx, cy, pulse, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }

  // ghosts
  for (const g of s.ghosts) {
    const gx = g.x * CELL + CELL / 2
    const gy = g.y * CELL + CELL / 2
    if (g.mode === 'eaten') {
      ctx.fillStyle = '#fff'
      ctx.beginPath()
      ctx.arc(gx - 3, gy - 2, 2.2, 0, Math.PI * 2)
      ctx.arc(gx + 3, gy - 2, 2.2, 0, Math.PI * 2)
      ctx.fill()
      continue
    }
    const frightened = g.mode === 'frightened'
    const flash = frightened && s.frightLeft < 2 && Math.floor(now / 120) % 2 === 0
    ctx.fillStyle = frightened ? (flash ? '#fff' : '#2a4dff') : g.color
    ctx.beginPath()
    ctx.arc(gx, gy - 1, CELL * 0.4, Math.PI, 0)
    ctx.lineTo(gx + CELL * 0.4, gy + CELL * 0.35)
    for (let i = 0; i < 3; i++) {
      const fx = gx + CELL * 0.4 - ((i + 1) * CELL * 0.8) / 3
      ctx.quadraticCurveTo(fx + CELL * 0.13, gy + CELL * 0.15, fx, gy + CELL * 0.35)
    }
    ctx.closePath()
    ctx.fill()
    if (!frightened) {
      ctx.fillStyle = '#fff'
      ctx.beginPath()
      ctx.arc(gx - 3.5, gy - 2, 2.8, 0, Math.PI * 2)
      ctx.arc(gx + 3.5, gy - 2, 2.8, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#1a2040'
      ctx.beginPath()
      ctx.arc(gx - 3.5 + g.dir.x, gy - 2 + g.dir.y, 1.4, 0, Math.PI * 2)
      ctx.arc(gx + 3.5 + g.dir.x, gy - 2 + g.dir.y, 1.4, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // pac-man
  if (s.dying <= 0 || Math.floor(now / 80) % 2 === 0) {
    const px = s.pac.x * CELL + CELL / 2
    const py = s.pac.y * CELL + CELL / 2
    const ang = Math.atan2(s.pacDir.y, s.pacDir.x)
    const mouth = s.dying > 0 ? Math.PI * (1 - s.dying / 1.4) : 0.25 + Math.abs(Math.sin(s.mouth)) * 0.35
    ctx.fillStyle = '#ffe14a'
    ctx.beginPath()
    ctx.moveTo(px, py)
    ctx.arc(px, py, CELL * 0.42, ang + mouth, ang - mouth + Math.PI * 2)
    ctx.closePath()
    ctx.fill()
  }

  if (!s.started) {
    ctx.fillStyle = 'rgba(5,6,10,0.55)'
    ctx.fillRect(0, H / 2 - 28, W, 56)
    ctx.fillStyle = '#ffe14a'
    ctx.font = '600 16px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('Press any arrow to start', W / 2, H / 2 + 5)
    ctx.textAlign = 'start'
  } else if (s.readyTimer > 0 && s.dying <= 0) {
    ctx.fillStyle = '#ff9ad5'
    ctx.font = '700 18px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('READY!', W / 2, 17 * CELL)
    ctx.textAlign = 'start'
  }
}
