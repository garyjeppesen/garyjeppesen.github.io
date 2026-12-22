import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Lightbulb, Undo2, Wand2, Shuffle, Repeat } from 'lucide-react'
import { GameShell } from '../GameShell'
import { getHighScore } from '../scores'
import { sfx, unlockAudio } from '../sfx'
import {
  RANK_LABEL,
  SUIT_GLYPH,
  autoStep,
  autoTarget,
  canAutoFinish,
  canDrop,
  deal,
  draw,
  findHint,
  grabbable,
  isRed,
  isStuck,
  isWon,
  locate,
  move,
  newSeed,
  timeBonus,
  type Card,
  type DrawMode,
  type Game,
  type Hint,
  type PileRef,
} from './klondike'

const DRAW_KEY = 'jeppos.solitaire.draw'
const HISTORY_LIMIT = 300

function readDrawMode(): DrawMode {
  try {
    return localStorage.getItem(DRAW_KEY) === '3' ? 3 : 1
  } catch {
    return 1
  }
}

type Layout = {
  cw: number
  ch: number
  gap: number
  left: number
  colX: (i: number) => number
  topY: number
  tabY: number
  height: number
  fan: number[] // per tableau column: [downStep, upStep] flattened as down,up pairs
}

type Drag = {
  ids: string[]
  from: PileRef
  pos: number
  startX: number
  startY: number
  dx: number
  dy: number
  active: boolean
  pointerId: number
}

function formatTime(s: number) {
  const m = Math.floor(s / 60)
  return `${m}:${String(s % 60).padStart(2, '0')}`
}

export function SolitaireGame({ onBack }: { onBack: () => void }) {
  const [game, setGame] = useState<Game>(() => deal(newSeed(), readDrawMode()))
  const [history, setHistory] = useState<Game[]>([])
  const [seconds, setSeconds] = useState(0)
  const [started, setStarted] = useState(false)
  const [paused, setPaused] = useState(false)
  const [over, setOver] = useState(false)
  const [finalScore, setFinalScore] = useState(0)
  const [muted, setMuted] = useState(false)
  const [hi, setHi] = useState(() => getHighScore('solitaire'))
  const [hint, setHint] = useState<Hint>(null)
  const [shake, setShake] = useState<string | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [autoRunning, setAutoRunning] = useState(false)
  const [size, setSize] = useState({ w: 640, h: 520 })
  const boardRef = useRef<HTMLDivElement>(null)

  const beep = useCallback(
    (fn: () => void) => {
      if (!muted) fn()
    },
    [muted],
  )

  // ——— sizing ———
  useLayoutEffect(() => {
    const el = boardRef.current
    if (!el) return
    // Size from the board's width and the screen height only (never from the
    // board's own height, which would feed back into itself).
    const measure = () => setSize({ w: el.clientWidth, h: window.innerHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  const layout: Layout = useMemo(() => {
    const gap = Math.max(4, Math.min(12, size.w * 0.014))
    // Fit seven columns across, and keep the whole table within ~70% of the screen height.
    const byWidth = Math.floor((size.w - gap * 8) / 7)
    const byHeight = Math.floor((size.h * 0.7 - gap * 3) / (1.4 * 5.3))
    const cw = Math.max(30, Math.min(96, byWidth, byHeight))
    const ch = Math.round(cw * 1.4)
    const topY = gap
    const tabY = topY + ch + gap * 1.6
    const height = Math.round(tabY + ch * 4.3)
    const fan: number[] = []
    for (const pile of game.tableau) {
      const downs = pile.filter((c) => !c.up).length
      const ups = pile.length - downs
      let down = ch * 0.13
      let up = ch * 0.28
      const need = tabY + ch + down * downs + up * Math.max(0, ups - 1)
      const room = height - gap
      if (need > room && pile.length > 1) {
        const scale = (room - tabY - ch) / (down * downs + up * Math.max(0, ups - 1))
        down *= Math.max(0.35, scale)
        up *= Math.max(0.3, scale)
      }
      fan.push(down, up)
    }
    // Center the seven columns when the height limit makes cards narrower than the board.
    const left = Math.max(gap, (size.w - (7 * cw + 6 * gap)) / 2)
    return { cw, ch, gap, left, colX: (i) => left + i * (cw + gap), topY, tabY, height, fan }
  }, [size, game.tableau])

  /** Where every card sits right now. */
  const positions = useMemo(() => {
    const pos = new Map<string, { x: number; y: number; z: number }>()
    const { colX, topY, tabY, cw, fan } = layout
    game.stock.forEach((c, i) => pos.set(c.id, { x: colX(0), y: topY, z: i }))
    const fanCount = game.drawMode === 3 ? Math.min(3, game.waste.length) : 1
    game.waste.forEach((c, i) => {
      const fromTop = game.waste.length - 1 - i
      const slot = fromTop < fanCount ? fanCount - 1 - fromTop : 0
      pos.set(c.id, { x: colX(1) + slot * cw * 0.26, y: topY, z: 100 + i })
    })
    game.foundations.forEach((pile, f) =>
      pile.forEach((c, i) => pos.set(c.id, { x: colX(3 + f), y: topY, z: 200 + i })),
    )
    game.tableau.forEach((pile, t) => {
      let y = tabY
      pile.forEach((c, i) => {
        pos.set(c.id, { x: colX(t), y, z: 300 + i })
        y += c.up ? fan[t * 2 + 1] : fan[t * 2]
      })
    })
    return pos
  }, [game, layout])

  // ——— timer ———
  useEffect(() => {
    if (!started || paused || over) return
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [started, paused, over])

  // ——— core actions ———
  const commit = useCallback(
    (next: Game) => {
      setHistory((h) => [...h.slice(-HISTORY_LIMIT + 1), game])
      setGame(next)
      setHint(null)
      if (!started) setStarted(true)
    },
    [game, started],
  )

  const newGame = useCallback((seed = newSeed(), mode: DrawMode = game.drawMode) => {
    setGame(deal(seed, mode))
    setHistory([])
    setSeconds(0)
    setStarted(false)
    setPaused(false)
    setOver(false)
    setFinalScore(0)
    setHint(null)
    setDrag(null)
    setAutoRunning(false)
  }, [game.drawMode])

  const undo = useCallback(() => {
    if (over || autoRunning || !history.length) return
    setGame(history[history.length - 1])
    setHistory(history.slice(0, -1))
    setHint(null)
    beep(sfx.move)
  }, [over, autoRunning, history, beep])

  const doDraw = useCallback(() => {
    if (paused || over || autoRunning) return
    const next = draw(game)
    if (!next) return
    beep(game.stock.length ? sfx.lock : sfx.rotate)
    commit(next)
  }, [game, paused, over, autoRunning, beep, commit])

  const tryMove = useCallback(
    (from: PileRef, pos: number, to: PileRef) => {
      const next = move(game, from, pos, to)
      if (!next) return false
      beep(to.kind === 'foundation' ? sfx.eat : sfx.move)
      commit(next)
      return true
    },
    [game, beep, commit],
  )

  const tapCard = useCallback(
    (id: string) => {
      const where = locate(game, id)
      if (!where) return
      if (where.ref.kind === 'stock') {
        doDraw()
        return
      }
      const to = autoTarget(game, where.ref, where.pos)
      if (to && tryMove(where.ref, where.pos, to)) return
      beep(sfx.warn)
      setShake(id)
      window.setTimeout(() => setShake((s) => (s === id ? null : s)), 320)
    },
    [game, doDraw, tryMove, beep],
  )

  const showHint = useCallback(() => {
    if (paused || over) return
    const h = findHint(game)
    setHint(h)
    beep(sfx.click)
    window.setTimeout(() => setHint((cur) => (cur === h ? null : cur)), 1800)
  }, [game, paused, over, beep])

  // ——— win / auto-finish ———
  useEffect(() => {
    if (over || !isWon(game)) return
    const total = game.score + timeBonus(seconds)
    setFinalScore(total)
    setOver(true)
    setAutoRunning(false)
    beep(sfx.level)
  }, [game, over, seconds, beep])

  useEffect(() => {
    if (!autoRunning || paused) return
    const id = window.setTimeout(() => {
      const next = autoStep(game)
      if (!next) {
        setAutoRunning(false)
        return
      }
      beep(sfx.eat)
      setGame(next)
    }, 110)
    return () => clearTimeout(id)
  }, [autoRunning, paused, game, beep])

  const startAutoFinish = useCallback(() => {
    if (!canAutoFinish(game) || over) return
    setHistory((h) => [...h.slice(-HISTORY_LIMIT + 1), game])
    setAutoRunning(true)
  }, [game, over])

  const stuck = useMemo(() => !over && started && isStuck(game), [game, over, started])
  const finishable = !over && !autoRunning && canAutoFinish(game)

  // ——— keyboard ———
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const k = e.key
      if (k === 'p' || k === 'P' || k === 'Escape') {
        e.preventDefault()
        if (!over) setPaused((p) => !p)
      } else if (k === 'r' || k === 'R') {
        e.preventDefault()
        newGame()
      } else if (paused || over) {
        return
      } else if (k === 'z' || k === 'Z' || k === 'u' || k === 'U') {
        e.preventDefault()
        undo()
      } else if (k === 'h' || k === 'H') {
        e.preventDefault()
        showHint()
      } else if (k === 'd' || k === 'D' || k === ' ') {
        e.preventDefault()
        doDraw()
      } else if (k === 'a' || k === 'A') {
        e.preventDefault()
        startAutoFinish()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [paused, over, newGame, undo, showHint, doDraw, startAutoFinish])

  // ——— pointer: tap, drag and drop ———
  function dropTarget(clientX: number, clientY: number): PileRef | null {
    const el = boardRef.current
    if (!el) return null
    const r = el.getBoundingClientRect()
    const x = clientX - r.left
    const y = clientY - r.top
    const { cw, ch, gap, left, colX, topY, tabY } = layout
    const col = Math.floor((x - left + gap / 2) / (cw + gap))
    if (col < 0 || col > 6) return null
    if (y >= tabY - gap) return { kind: 'tableau', index: col }
    if (y >= topY - gap && y <= topY + ch + gap && col >= 3) {
      if (x >= colX(col) - gap && x <= colX(col) + cw + gap) return { kind: 'foundation', index: col - 3 }
    }
    return null
  }

  function onCardPointerDown(e: React.PointerEvent, card: Card) {
    if (paused || over || autoRunning) return
    if (e.button !== 0 && e.pointerType === 'mouse') return
    unlockAudio()
    const where = locate(game, card.id)
    if (!where) return
    if (where.ref.kind === 'stock') {
      e.preventDefault()
      doDraw()
      return
    }
    const cards = grabbable(game, where.ref, where.pos)
    if (!cards) {
      return
    }
    e.preventDefault()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    setDrag({
      ids: cards.map((c) => c.id),
      from: where.ref,
      pos: where.pos,
      startX: e.clientX,
      startY: e.clientY,
      dx: 0,
      dy: 0,
      active: false,
      pointerId: e.pointerId,
    })
  }

  function onCardPointerMove(e: React.PointerEvent) {
    if (!drag || e.pointerId !== drag.pointerId) return
    const dx = e.clientX - drag.startX
    const dy = e.clientY - drag.startY
    const active = drag.active || Math.hypot(dx, dy) > 6
    if (active && !drag.active) beep(sfx.click)
    setDrag({ ...drag, dx, dy, active })
  }

  function onCardPointerUp(e: React.PointerEvent, card: Card) {
    if (!drag || e.pointerId !== drag.pointerId) return
    const d = drag
    setDrag(null)
    if (!d.active) {
      tapCard(card.id)
      return
    }
    // Aim with the middle of the lead card, not the finger, so drops feel natural.
    const leadPos = positions.get(d.ids[0])
    const el = boardRef.current
    let target: PileRef | null = null
    if (leadPos && el) {
      const r = el.getBoundingClientRect()
      target = dropTarget(
        r.left + leadPos.x + d.dx + layout.cw / 2,
        r.top + leadPos.y + d.dy + layout.ch * 0.35,
      )
    }
    if (!target) target = dropTarget(e.clientX, e.clientY)
    if (target && tryMove(d.from, d.pos, target)) return
    if (target) beep(sfx.warn)
  }

  // ——— render helpers ———
  const hintIds = new Set<string>()
  let hintTo: PileRef | null = null
  if (hint?.type === 'move') {
    const cards = grabbable(game, hint.from, hint.pos)
    cards?.forEach((c) => hintIds.add(c.id))
    hintTo = hint.to
  }
  const dragIds = new Set(drag?.active ? drag.ids : [])
  const legalTarget = (to: PileRef) => {
    if (!drag?.active) return false
    const cards = grabbable(game, drag.from, drag.pos)
    return !!cards && canDrop(game, cards, to)
  }

  const allCards = [...game.stock, ...game.waste, ...game.foundations.flat(), ...game.tableau.flat()]
  const { cw, ch, colX, topY, tabY } = layout
  const cardStyle = { '--cw': `${cw}px`, '--ch': `${ch}px` } as CSSProperties

  const slot = (key: string, x: number, y: number, label: string, ref: PileRef | null, onClick?: () => void) => {
    const isHint = hintTo && ref && hintTo.kind === ref.kind && 'index' in hintTo && 'index' in ref && hintTo.index === ref.index
    const ok = ref ? legalTarget(ref) : false
    return (
      <div
        key={key}
        className={`sol-slot ${isHint ? 'is-hint' : ''} ${ok ? 'is-legal' : ''} ${onClick ? 'is-button' : ''}`}
        style={{ left: x, top: y, width: cw, height: ch }}
        onClick={onClick}
        role={onClick ? 'button' : undefined}
        aria-label={onClick ? label : undefined}
      >
        <span>{label}</span>
      </div>
    )
  }

  return (
    <GameShell
      title="Solitaire"
      gameId="solitaire"
      highScore={hi}
      score={over ? finalScore : game.score}
      paused={paused}
      over={over}
      muted={muted}
      onBack={onBack}
      onPause={() => !over && setPaused((p) => !p)}
      onRestart={() => newGame()}
      onToggleMute={() => setMuted((m) => !m)}
      onHighScoreChange={setHi}
      overlayTitle={over ? `You won! ${finalScore.toLocaleString()} pts` : undefined}
      overlayHint={
        over
          ? `${game.moves} moves in ${formatTime(seconds)} · time bonus ${timeBonus(seconds).toLocaleString()}`
          : undefined
      }
      cabinetTag="Solitaire"
      extraStats={
        <>
          <span>
            <em>Moves</em> {game.moves}
          </span>
          <span>
            <em>Time</em> {formatTime(seconds)}
          </span>
          <span>
            <em>Deal</em> #{game.seed}
          </span>
          <button
            type="button"
            className="arcade-chip btn"
            onClick={() => {
              const mode: DrawMode = game.drawMode === 1 ? 3 : 1
              try {
                localStorage.setItem(DRAW_KEY, String(mode))
              } catch {
                /* ignore */
              }
              newGame(newSeed(), mode)
            }}
            title="Switch draw mode (starts a new deal)"
          >
            Draw {game.drawMode} · switch
          </button>
        </>
      }
      controls={
        <>
          <span>Tap or click a card to auto-move</span>
          <span>Drag to place</span>
          <span>Z undo · H hint · D draw · A finish</span>
          <span>P pause · R new deal</span>
        </>
      }
    >
      <div className="sol-wrap">
        <div className="sol-toolbar">
          <button type="button" className="os-btn" onClick={undo} disabled={!history.length || over || autoRunning} aria-label="Undo" title="Undo (Z)">
            <Undo2 size={15} /> <span className="sol-lbl">Undo</span>
          </button>
          <button type="button" className="os-btn" onClick={showHint} disabled={over || autoRunning} aria-label="Hint" title="Hint (H)">
            <Lightbulb size={15} /> <span className="sol-lbl">Hint</span>
          </button>
          {finishable && (
            <button type="button" className="os-btn primary" onClick={startAutoFinish}>
              <Wand2 size={15} /> Auto-finish
            </button>
          )}
          <span className="sol-toolbar-spacer" />
          <button type="button" className="os-btn" onClick={() => newGame(game.seed)} title="Play this deal again" aria-label="Replay this deal">
            <Repeat size={15} /> <span className="sol-lbl">Replay</span>
          </button>
          <button type="button" className="os-btn" onClick={() => newGame()} aria-label="New deal" title="New deal">
            <Shuffle size={15} /> <span className="sol-lbl">New deal</span>
          </button>
        </div>

        <div
          ref={boardRef}
          className={`sol-board ${over ? 'is-won' : ''}`}
          style={{ ...cardStyle, height: layout.height }}
        >
          {/* empty slots */}
          {slot(
            'stock',
            colX(0),
            topY,
            game.stock.length ? '' : game.waste.length ? '↻' : '',
            null,
            !game.stock.length && game.waste.length ? doDraw : undefined,
          )}
          {slot('waste', colX(1), topY, '', null)}
          {[0, 1, 2, 3].map((f) => slot(`f${f}`, colX(3 + f), topY, 'A', { kind: 'foundation', index: f }))}
          {[0, 1, 2, 3, 4, 5, 6].map((t) => slot(`t${t}`, colX(t), tabY, 'K', { kind: 'tableau', index: t }))}

          {hint?.type === 'draw' && <div className="sol-stock-pulse" style={{ left: colX(0), top: topY, width: cw, height: ch }} />}

          {/* cards */}
          {allCards.map((c) => {
            const p = positions.get(c.id)!
            const dragging = dragIds.has(c.id)
            const x = p.x + (dragging ? drag!.dx : 0)
            const y = p.y + (dragging ? drag!.dy : 0)
            return (
              <div
                key={c.id}
                className={[
                  'sol-card',
                  c.up ? 'up' : 'down',
                  c.up && isRed(c.suit) ? 'red' : '',
                  dragging ? 'is-dragging' : '',
                  hintIds.has(c.id) ? 'is-hint' : '',
                  shake === c.id ? 'is-shake' : '',
                ].join(' ')}
                style={{
                  transform: `translate(${x}px, ${y}px)`,
                  zIndex: dragging ? 2000 + p.z : p.z,
                }}
                onPointerDown={(e) => onCardPointerDown(e, c)}
                onPointerMove={onCardPointerMove}
                onPointerUp={(e) => onCardPointerUp(e, c)}
                onPointerCancel={() => setDrag(null)}
                aria-label={c.up ? `${RANK_LABEL[c.rank]} of ${({ S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' } as const)[c.suit]}` : 'Face-down card'}
              >
                {c.up ? (
                  <>
                    <span className="sol-corner">
                      <b>{RANK_LABEL[c.rank]}</b>
                      <i>{SUIT_GLYPH[c.suit]}</i>
                    </span>
                    <span className="sol-pip">{c.rank > 10 ? RANK_LABEL[c.rank] : SUIT_GLYPH[c.suit]}</span>
                    {c.rank > 10 && <span className="sol-face-suit">{SUIT_GLYPH[c.suit]}</span>}
                    <span className="sol-corner flip">
                      <b>{RANK_LABEL[c.rank]}</b>
                      <i>{SUIT_GLYPH[c.suit]}</i>
                    </span>
                  </>
                ) : (
                  <span className="sol-back" aria-hidden>
                    ✦
                  </span>
                )}
              </div>
            )
          })}

          {stuck && !paused && (
            <div className="sol-banner" role="status">
              <strong>No more moves</strong>
              <span>Undo a few moves to try another line, or start a new deal.</span>
              <div>
                <button type="button" className="os-btn" onClick={undo} disabled={!history.length}>
                  <Undo2 size={15} /> Undo
                </button>
                <button type="button" className="os-btn primary" onClick={() => newGame()}>
                  <Shuffle size={15} /> New deal
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </GameShell>
  )
}
