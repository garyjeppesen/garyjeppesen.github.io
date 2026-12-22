import { useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import { TouchControls, type PadLayout } from './TouchControls'
import {
  formatScore,
  getBoard,
  getHighScore,
  getLastInitials,
  qualifiesForBoard,
  submitScore,
  type GameId,
  type ScoreEntry,
} from './scores'

export type GameShellProps = {
  title: string
  gameId: GameId
  highScore: number
  score: number
  extraStats?: ReactNode
  paused: boolean
  over: boolean
  muted?: boolean
  onBack: () => void
  onPause: () => void
  onRestart: () => void
  onToggleMute?: () => void
  onHighScoreChange?: (score: number) => void
  controls: ReactNode
  children: ReactNode
  overlayTitle?: string
  overlayHint?: string
  cabinetTag?: string
  /** On-screen buttons (touch, mouse and trackpad). */
  pad?: PadLayout
}

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('')

export function GameShell({
  title,
  gameId,
  highScore,
  score,
  extraStats,
  paused,
  over,
  muted,
  onBack,
  onPause,
  onRestart,
  onToggleMute,
  onHighScoreChange,
  controls,
  children,
  overlayTitle,
  overlayHint,
  cabinetTag = 'Cabinet',
  pad,
}: GameShellProps) {
  const [board, setBoard] = useState<ScoreEntry[]>(() => getBoard(gameId))
  const [entryMode, setEntryMode] = useState(false)
  const [saved, setSaved] = useState(false)
  const [chars, setChars] = useState(() => getLastInitials().split(''))
  const [slot, setSlot] = useState(0)

  useEffect(() => {
    if (!over) {
      setEntryMode(false)
      setSaved(false)
      setChars(getLastInitials().split(''))
      setSlot(0)
      setBoard(getBoard(gameId))
      return
    }
    if (qualifiesForBoard(gameId, score)) {
      setEntryMode(true)
      setSaved(false)
    } else {
      setEntryMode(false)
      setBoard(getBoard(gameId))
    }
  }, [over, gameId, score])

  function nudge(delta: number) {
    setChars((prev) => {
      const next = [...prev]
      const i = CHARS.indexOf(next[slot] ?? 'A')
      const idx = (i < 0 ? 0 : i) + delta
      next[slot] = CHARS[(idx + CHARS.length) % CHARS.length]
      return next
    })
  }

  function confirmInitials() {
    const initials = chars.join('').slice(0, 3)
    const next = submitScore(gameId, score, initials)
    setBoard(next)
    setEntryMode(false)
    setSaved(true)
    onHighScoreChange?.(next[0]?.score ?? getHighScore(gameId))
  }

  useEffect(() => {
    if (!over || !entryMode) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        nudge(1)
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        nudge(-1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        setSlot((s) => Math.max(0, s - 1))
      } else if (e.key === 'ArrowRight' || e.key === 'Tab') {
        e.preventDefault()
        setSlot((s) => Math.min(2, s + 1))
      } else if (e.key === 'Enter') {
        e.preventDefault()
        confirmInitials()
      } else if (/^[a-zA-Z0-9]$/.test(e.key)) {
        e.preventDefault()
        const ch = e.key.toUpperCase()
        setChars((prev) => {
          const next = [...prev]
          next[slot] = ch
          return next
        })
        setSlot((s) => Math.min(2, s + 1))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nudge/confirm close over stable UI
  }, [over, entryMode, slot, chars, gameId, score])

  const showOverlay = paused || over
  const best = Math.max(highScore, board[0]?.score ?? 0)
  const isNewBest = over && score > 0 && score >= best && (entryMode || saved)

  return (
    <div className="arcade-play">
      <div className="arcade-brand-strip" aria-hidden>
        <span>JeppOS Arcade</span>
        <span className="arcade-brand-dot" />
        <span>{cabinetTag}</span>
      </div>

      <header className="arcade-play-bar">
        <button type="button" className="os-btn" onClick={onBack}>
          <ArrowLeft size={14} /> Lobby
        </button>
        <div className="arcade-play-title">
          <strong>{title}</strong>
          <em>
            Score {formatScore(score)} · Best {formatScore(best)}
            {muted ? ' · muted' : ' · SFX on'}
          </em>
        </div>
        <div className="arcade-play-actions">
          {onToggleMute && (
            <button
              type="button"
              className={`os-btn icon ${muted ? 'is-muted' : ''}`}
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
              title={muted ? 'Unmute (SFX built-in)' : 'Mute'}
            >
              {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
          )}
          <button type="button" className="os-btn icon" onClick={onPause} disabled={over}>
            {paused ? <Play size={14} /> : <Pause size={14} />}
          </button>
          <button type="button" className="os-btn icon" onClick={onRestart} aria-label="Restart">
            <RotateCcw size={14} />
          </button>
        </div>
      </header>

      {extraStats && <div className="arcade-stats">{extraStats}</div>}

      <div className="arcade-stage-wrap">
        {children}
        {showOverlay && (
          <div className="arcade-overlay" onPointerDown={(e) => e.stopPropagation()}>
            <p className="arcade-overlay-kicker">
              {over ? 'GAME OVER' : 'PAUSED'} · JeppOS Arcade
            </p>
            <h3>{overlayTitle ?? (over ? `${formatScore(score)} pts` : 'Paused')}</h3>

            {over && entryMode ? (
              <>
                <p className="arcade-hs-prompt">Enter your initials</p>
                <div className="arcade-initials" role="group" aria-label="Initials">
                  {[0, 1, 2].map((i) => (
                    <button
                      key={i}
                      type="button"
                      className={`arcade-initial-slot ${slot === i ? 'is-active' : ''}`}
                      onClick={() => setSlot(i)}
                      onWheel={(e) => {
                        setSlot(i)
                        nudge(e.deltaY < 0 ? 1 : -1)
                      }}
                    >
                      {chars[i] ?? 'A'}
                    </button>
                  ))}
                </div>
                <p className="arcade-hs-hint">↑↓ change · ←→ move · Enter save</p>
                <div className="arcade-overlay-actions">
                  <button type="button" className="os-btn primary" onClick={confirmInitials}>
                    Save score
                  </button>
                </div>
              </>
            ) : (
              <>
                <p>
                  {overlayHint ??
                    (over
                      ? isNewBest
                        ? 'New high score!'
                        : 'Press R to play again'
                      : 'Press P or Esc to resume')}
                </p>
                {over && board.length > 0 && (
                  <ol className="arcade-board">
                    {board.map((row, i) => (
                      <li key={`${row.initials}-${row.score}-${row.at}-${i}`}>
                        <span className="arcade-board-rank">{i + 1}</span>
                        <span className="arcade-board-ini">{row.initials}</span>
                        <span className="arcade-board-score">{formatScore(row.score)}</span>
                      </li>
                    ))}
                  </ol>
                )}
                <div className="arcade-overlay-actions">
                  {over ? (
                    <button type="button" className="os-btn primary" onClick={onRestart}>
                      Play again
                    </button>
                  ) : (
                    <button type="button" className="os-btn primary" onClick={onPause}>
                      Resume
                    </button>
                  )}
                  <button type="button" className="os-btn" onClick={onBack}>
                    Lobby
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {pad && <TouchControls layout={pad} />}

      <footer className="arcade-controls">{controls}</footer>
    </div>
  )
}
