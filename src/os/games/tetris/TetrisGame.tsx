import { useCallback, useEffect, useRef, useState } from 'react'
import { GameShell } from '../GameShell'
import { PADS } from '../pads'
import { formatScore, getHighScore } from '../scores'
import { sfx, unlockAudio } from '../sfx'

const COLS = 10
const ROWS = 20
const CELL = 28
const NEXT_N = 5

type Cell = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7
type PieceId = 1 | 2 | 3 | 4 | 5 | 6 | 7

const COLORS: Record<PieceId, string> = {
  1: '#00f0f0', // I
  2: '#f0f000', // O
  3: '#a000f0', // T
  4: '#00f000', // S
  5: '#f00000', // Z
  6: '#0000f0', // J
  7: '#f0a000', // L
}

/** Shapes as 4 rotation states of [r,c] offsets */
const SHAPES: Record<PieceId, number[][][]> = {
  1: [
    [[0, 0], [0, 1], [0, 2], [0, 3]],
    [[0, 2], [1, 2], [2, 2], [3, 2]],
    [[2, 0], [2, 1], [2, 2], [2, 3]],
    [[0, 1], [1, 1], [2, 1], [3, 1]],
  ],
  2: [
    [[0, 1], [0, 2], [1, 1], [1, 2]],
    [[0, 1], [0, 2], [1, 1], [1, 2]],
    [[0, 1], [0, 2], [1, 1], [1, 2]],
    [[0, 1], [0, 2], [1, 1], [1, 2]],
  ],
  3: [
    [[0, 1], [1, 0], [1, 1], [1, 2]],
    [[0, 1], [1, 1], [1, 2], [2, 1]],
    [[1, 0], [1, 1], [1, 2], [2, 1]],
    [[0, 1], [1, 0], [1, 1], [2, 1]],
  ],
  4: [
    [[0, 1], [0, 2], [1, 0], [1, 1]],
    [[0, 1], [1, 1], [1, 2], [2, 2]],
    [[1, 1], [1, 2], [2, 0], [2, 1]],
    [[0, 0], [1, 0], [1, 1], [2, 1]],
  ],
  5: [
    [[0, 0], [0, 1], [1, 1], [1, 2]],
    [[0, 2], [1, 1], [1, 2], [2, 1]],
    [[1, 0], [1, 1], [2, 1], [2, 2]],
    [[0, 1], [1, 0], [1, 1], [2, 0]],
  ],
  6: [
    [[0, 0], [1, 0], [1, 1], [1, 2]],
    [[0, 1], [0, 2], [1, 1], [2, 1]],
    [[1, 0], [1, 1], [1, 2], [2, 2]],
    [[0, 1], [1, 1], [2, 0], [2, 1]],
  ],
  7: [
    [[0, 2], [1, 0], [1, 1], [1, 2]],
    [[0, 1], [1, 1], [2, 1], [2, 2]],
    [[1, 0], [1, 1], [1, 2], [2, 0]],
    [[0, 0], [0, 1], [1, 1], [2, 1]],
  ],
}

/** SRS wall-kick offsets (JLSTZ) then I */
const KICKS_JLSTZ: Record<string, [number, number][]> = {
  '0>1': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '1>0': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  '1>2': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  '2>1': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '2>3': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '3>2': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '3>0': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '0>3': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
}

const KICKS_I: Record<string, [number, number][]> = {
  '0>1': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
  '1>0': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
  '1>2': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
  '2>1': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
  '2>3': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
  '3>2': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
  '3>0': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
  '0>3': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
}

type Piece = { id: PieceId; r: number; c: number; rot: number }

function emptyBoard(): Cell[][] {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(0) as Cell[])
}

function shuffleBag(): PieceId[] {
  const bag: PieceId[] = [1, 2, 3, 4, 5, 6, 7]
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[bag[i], bag[j]] = [bag[j], bag[i]]
  }
  return bag
}

function cellsOf(p: Piece): [number, number][] {
  return SHAPES[p.id][p.rot].map(([dr, dc]) => [p.r + dr, p.c + dc])
}

function collides(board: Cell[][], p: Piece): boolean {
  for (const [r, c] of cellsOf(p)) {
    if (c < 0 || c >= COLS || r >= ROWS) return true
    if (r >= 0 && board[r][c]) return true
  }
  return false
}

function gravityMs(level: number): number {
  const table = [
    800, 720, 630, 550, 470, 380, 300, 220, 130, 100, 80, 80, 80, 70, 70, 70, 50, 50, 50, 30,
  ]
  return table[Math.min(level - 1, table.length - 1)] ?? 30
}

type Debris = {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
  color: string
  size: number
  rot: number
  vr: number
}

type Snap = {
  board: Cell[][]
  queue: PieceId[]
  bag: PieceId[]
  current: Piece | null
  hold: PieceId | null
  canHold: boolean
  score: number
  lines: number
  level: number
  combo: number
  b2b: boolean
  over: boolean
  paused: boolean
  clearing: number[] | null
  clearFlash: number
  debris: Debris[]
  lockMs: number
  dropAcc: number
  soft: boolean
  muted: boolean
}

function spawn(id: PieceId): Piece {
  return { id, r: id === 1 ? -1 : 0, c: 3, rot: 0 }
}

function takeNext(s: Snap): { piece: Piece; queue: PieceId[]; bag: PieceId[] } {
  let bag = [...s.bag]
  let queue = [...s.queue]
  while (queue.length < NEXT_N + 1) {
    if (bag.length === 0) bag = shuffleBag()
    queue.push(bag.shift()!)
  }
  const id = queue.shift()!
  return { piece: spawn(id), queue, bag }
}

function createSnap(): Snap {
  let bag = shuffleBag()
  const queue: PieceId[] = []
  while (queue.length < NEXT_N + 1) {
    if (bag.length === 0) bag = shuffleBag()
    queue.push(bag.shift()!)
  }
  const id = queue.shift()!
  return {
    board: emptyBoard(),
    queue,
    bag,
    current: spawn(id),
    hold: null,
    canHold: true,
    score: 0,
    lines: 0,
    level: 1,
    combo: -1,
    b2b: false,
    over: false,
    paused: false,
    clearing: null,
    clearFlash: 0,
    debris: [],
    lockMs: 0,
    dropAcc: 0,
    soft: false,
    muted: false,
  }
}

function lineScore(n: number, level: number, b2b: boolean): number {
  const base = [0, 100, 300, 500, 800][n] ?? 0
  let pts = base * level
  if (n === 4 && b2b) pts = Math.floor(pts * 1.5)
  return pts
}

export function TetrisGame({ onBack }: { onBack: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sideRef = useRef<HTMLCanvasElement>(null)
  const state = useRef<Snap>(createSnap())
  const [, bump] = useState(0)
  const refresh = useCallback(() => bump((n) => n + 1), [])
  const [hi, setHi] = useState(() => getHighScore('tetris'))

  const beep = useCallback((fn: () => void) => {
    if (!state.current.muted) fn()
  }, [])

  const lockPiece = useCallback(() => {
    const s = state.current
    if (!s.current) return
    const p = s.current
    for (const [r, c] of cellsOf(p)) {
      if (r < 0) {
        s.over = true
        s.current = null
        beep(sfx.die)
        setHi((h) => Math.max(h, s.score))
        refresh()
        return
      }
      s.board[r][c] = p.id
    }
    beep(sfx.lock)

    const full: number[] = []
    for (let r = 0; r < ROWS; r++) {
      if (s.board[r].every((c) => c !== 0)) full.push(r)
    }

    if (full.length) {
      s.clearing = full
      s.clearFlash = 520
      s.debris = []
      for (const r of full) {
        for (let c = 0; c < COLS; c++) {
          const id = s.board[r][c]
          if (!id) continue
          for (let n = 0; n < 3; n++) {
            s.debris.push({
              x: c * CELL + CELL / 2,
              y: r * CELL + CELL / 2,
              vx: (Math.random() - 0.5) * 7,
              vy: -2 - Math.random() * 5,
              life: 420 + Math.random() * 120,
              max: 520,
              color: COLORS[id as PieceId],
              size: 4 + Math.random() * 8,
              rot: Math.random() * Math.PI,
              vr: (Math.random() - 0.5) * 0.35,
            })
          }
          // clear visual cell immediately — debris carries the color
          s.board[r][c] = 0
        }
      }
      const n = full.length
      const wasB2b = s.b2b && n === 4
      s.score += lineScore(n, s.level, wasB2b)
      if (n > 0) {
        s.combo += 1
        if (s.combo > 0) s.score += 50 * s.combo * s.level
      }
      s.b2b = n === 4
      s.lines += n
      s.level = Math.floor(s.lines / 10) + 1
      beep(n === 4 ? sfx.tetris : sfx.clear)
    } else {
      s.combo = -1
      const next = takeNext(s)
      s.current = next.piece
      s.queue = next.queue
      s.bag = next.bag
      s.canHold = true
      if (collides(s.board, s.current)) {
        s.over = true
        beep(sfx.die)
        setHi((h) => Math.max(h, s.score))
      }
    }
    s.lockMs = 0
    refresh()
  }, [beep, refresh])

  const finishClear = useCallback(() => {
    const s = state.current
    if (!s.clearing) return
    const keep = s.board.filter((_, r) => !s.clearing!.includes(r))
    while (keep.length < ROWS) keep.unshift(Array(COLS).fill(0) as Cell[])
    s.board = keep
    s.clearing = null
    s.debris = []
    const next = takeNext(s)
    s.current = next.piece
    s.queue = next.queue
    s.bag = next.bag
    s.canHold = true
    if (collides(s.board, s.current)) {
      s.over = true
      beep(sfx.die)
      setHi((h) => Math.max(h, s.score))
    }
    refresh()
  }, [beep, refresh])

  const tryMove = useCallback(
    (dr: number, dc: number) => {
      const s = state.current
      if (!s.current || s.over || s.paused || s.clearing) return false
      const next = { ...s.current, r: s.current.r + dr, c: s.current.c + dc }
      if (collides(s.board, next)) return false
      s.current = next
      if (dr === 0) beep(sfx.move)
      if (dr > 0 && s.soft) {
        s.score += 1
        s.lockMs = 0
      } else if (dr > 0) {
        s.lockMs = 0
      }
      refresh()
      return true
    },
    [beep, refresh],
  )

  const tryRotate = useCallback(
    (dir: 1 | -1) => {
      const s = state.current
      if (!s.current || s.over || s.paused || s.clearing) return
      const p = s.current
      if (p.id === 2) return
      const from = p.rot
      const to = (p.rot + dir + 4) % 4
      const key = `${from}>${to}`
      const kicks = p.id === 1 ? KICKS_I[key] : KICKS_JLSTZ[key]
      for (const [dc, dr] of kicks ?? [[0, 0]]) {
        // SRS tables are (x,y) with y up → our r increases down, so invert y
        const next = { ...p, rot: to, c: p.c + dc, r: p.r - dr }
        if (!collides(s.board, next)) {
          s.current = next
          s.lockMs = 0
          beep(sfx.rotate)
          refresh()
          return
        }
      }
    },
    [beep, refresh],
  )

  const hardDrop = useCallback(() => {
    const s = state.current
    if (!s.current || s.over || s.paused || s.clearing) return
    let dist = 0
    let piece = s.current
    while (true) {
      const next: Piece = { ...piece, r: piece.r + 1 }
      if (collides(s.board, next)) break
      piece = next
      dist++
    }
    s.current = piece
    s.score += dist * 2
    beep(sfx.drop)
    lockPiece()
  }, [beep, lockPiece])

  const hold = useCallback(() => {
    const s = state.current
    if (!s.current || !s.canHold || s.over || s.paused || s.clearing) return
    const cur = s.current.id
    if (s.hold == null) {
      s.hold = cur
      const next = takeNext(s)
      s.current = next.piece
      s.queue = next.queue
      s.bag = next.bag
    } else {
      const swapped = s.hold
      s.hold = cur
      s.current = spawn(swapped)
    }
    s.canHold = false
    beep(sfx.click)
    if (collides(s.board, s.current)) {
      s.over = true
      beep(sfx.die)
      setHi((h) => Math.max(h, s.score))
    }
    refresh()
  }, [beep, refresh])

  const restart = useCallback(() => {
    state.current = createSnap()
    refresh()
  }, [refresh])

  const togglePause = useCallback(() => {
    const s = state.current
    if (s.over) return
    s.paused = !s.paused
    beep(sfx.pause)
    refresh()
  }, [beep, refresh])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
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
      if (s.over || s.paused || s.clearing) return
      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault()
          tryMove(0, -1)
          break
        case 'ArrowRight':
          e.preventDefault()
          tryMove(0, 1)
          break
        case 'ArrowDown':
          e.preventDefault()
          s.soft = true
          tryMove(1, 0)
          break
        case 'ArrowUp':
        case 'x':
        case 'X':
          e.preventDefault()
          tryRotate(1)
          break
        case 'z':
        case 'Z':
        case 'Control':
          e.preventDefault()
          tryRotate(-1)
          break
        case ' ':
          e.preventDefault()
          hardDrop()
          break
        case 'c':
        case 'C':
        case 'Shift':
          e.preventDefault()
          hold()
          break
      }
    }
    function onUp(e: KeyboardEvent) {
      if (e.key === 'ArrowDown') state.current.soft = false
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onUp)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onUp)
    }
  }, [hardDrop, hold, restart, togglePause, tryMove, tryRotate])

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(48, now - last)
      last = now
      const s = state.current
      if (!s.over && !s.paused) {
        if (s.clearing) {
          s.clearFlash -= dt
          for (const d of s.debris) {
            d.vy += 0.22 * (dt / 16)
            d.x += d.vx * (dt / 16)
            d.y += d.vy * (dt / 16)
            d.rot += d.vr * (dt / 16)
            d.life -= dt
          }
          s.debris = s.debris.filter((d) => d.life > 0)
          if (s.clearFlash <= 0) finishClear()
        } else if (s.current) {
          const interval = s.soft ? Math.min(50, gravityMs(s.level) / 20) : gravityMs(s.level)
          s.dropAcc += dt
          while (s.dropAcc >= interval) {
            s.dropAcc -= interval
            if (!tryMove(1, 0)) {
              s.lockMs += interval
              if (s.lockMs >= 500) {
                lockPiece()
                break
              }
            } else {
              s.lockMs = 0
            }
          }
        }
      }
      draw()
      raf = requestAnimationFrame(tick)
    }

    function drawCell(
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      id: Cell,
      alpha = 1,
    ) {
      if (!id) return
      const color = COLORS[id as PieceId]
      ctx.globalAlpha = alpha
      const g = ctx.createLinearGradient(x, y, x, y + CELL)
      g.addColorStop(0, color)
      g.addColorStop(1, '#00000055')
      ctx.fillStyle = g
      ctx.shadowColor = color
      ctx.shadowBlur = 8
      ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2)
      ctx.shadowBlur = 0
      ctx.fillStyle = '#ffffff40'
      ctx.fillRect(x + 2, y + 2, CELL - 4, 4)
      ctx.globalAlpha = 1
    }

    function draw() {
      const canvas = canvasRef.current
      const side = sideRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const s = state.current
      const W = COLS * CELL
      const H = ROWS * CELL
      ctx.fillStyle = '#070b12'
      ctx.fillRect(0, 0, W, H)

      // subtle scan lines
      ctx.fillStyle = 'rgba(255,255,255,0.015)'
      for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1)

      ctx.strokeStyle = '#152033'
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

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          drawCell(ctx, c * CELL, r * CELL, s.board[r][c])
        }
      }

      // row disintegration shards
      for (const d of s.debris) {
        const a = Math.max(0, d.life / d.max)
        ctx.save()
        ctx.translate(d.x, d.y)
        ctx.rotate(d.rot)
        ctx.globalAlpha = a
        ctx.fillStyle = d.color
        ctx.shadowColor = d.color
        ctx.shadowBlur = 12
        ctx.fillRect(-d.size / 2, -d.size / 2, d.size, d.size)
        ctx.restore()
      }
      ctx.globalAlpha = 1
      ctx.shadowBlur = 0

      // white flash band on clearing rows
      if (s.clearing) {
        const pulse = Math.max(0, s.clearFlash / 520)
        for (const r of s.clearing) {
          ctx.fillStyle = `rgba(255,255,255,${0.12 * pulse})`
          ctx.fillRect(0, r * CELL, W, CELL)
        }
      }

      if (s.current && !s.clearing) {
        for (const [r, c] of cellsOf(s.current)) {
          if (r >= 0) drawCell(ctx, c * CELL, r * CELL, s.current.id)
        }
      }

      // brand watermark
      ctx.fillStyle = 'rgba(232,238,244,0.08)'
      ctx.font = '600 10px IBM Plex Mono, monospace'
      ctx.fillText('JeppOS Arcade', 8, H - 8)

      if (side) {
        const sctx = side.getContext('2d')
        if (sctx) {
          sctx.fillStyle = '#070b12'
          sctx.fillRect(0, 0, side.width, side.height)
          sctx.fillStyle = '#8fa0b4'
          sctx.font = '600 11px IBM Plex Mono, monospace'
          sctx.fillText('HOLD', 12, 18)
          sctx.fillText('NEXT', 12, 110)

          const drawMini = (id: PieceId | null, ox: number, oy: number) => {
            if (!id) return
            const size = 14
            for (const [dr, dc] of SHAPES[id][0]) {
              sctx.fillStyle = COLORS[id]
              sctx.shadowColor = COLORS[id]
              sctx.shadowBlur = 6
              sctx.fillRect(ox + dc * size, oy + dr * size, size - 1, size - 1)
              sctx.shadowBlur = 0
            }
          }
          drawMini(s.hold, 18, 28)
          s.queue.slice(0, NEXT_N).forEach((id, i) => drawMini(id, 18, 122 + i * 52))
        }
      }
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [finishClear, lockPiece, tryMove])

  const s = state.current

  return (
    <GameShell
      pad={PADS.tetris}
      title="Tetris"
      gameId="tetris"
      cabinetTag="Tetris"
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
            <em>Lines</em> {s.lines}
          </span>
          <span>
            <em>Combo</em> {Math.max(0, s.combo)}
          </span>
          {s.b2b && (
            <span className="arcade-chip">
              <em>B2B</em> ready
            </span>
          )}
        </>
      }
      controls={
        <>
          <span>← → move</span>
          <span>↓ soft</span>
          <span>↑ / X rotate</span>
          <span>Z CCW</span>
          <span>Space hard drop</span>
          <span>C / Shift hold</span>
          <span>P pause</span>
          <span>R restart</span>
        </>
      }
    >
      <div className="tetris-layout">
        <canvas
          ref={canvasRef}
          width={COLS * CELL}
          height={ROWS * CELL}
          className="arcade-canvas"
          tabIndex={0}
        />
        <canvas ref={sideRef} width={100} height={ROWS * CELL} className="tetris-side" />
      </div>
    </GameShell>
  )
}
