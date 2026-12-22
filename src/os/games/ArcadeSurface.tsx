import { lazy, Suspense, useState, type ComponentType } from 'react'
import {
  Crosshair,
  Gamepad2,
  Joystick,
  Orbit,
  PanelLeft,
  PersonStanding,
  Rocket,
  Spade,
  Squircle,
  Target,
} from 'lucide-react'
import {
  formatScore,
  getHighScore,
  consumeArcadeLaunch,
  type GameId,
} from './scores'
import { sfx, unlockAudio } from './sfx'

type GameProps = { onBack: () => void }

const TetrisGame = lazy(() =>
  import('./tetris/TetrisGame').then((m) => ({ default: m.TetrisGame })),
)
const SnakeGame = lazy(() =>
  import('./snake/SnakeGame').then((m) => ({ default: m.SnakeGame })),
)
const BreakoutGame = lazy(() =>
  import('./breakout/BreakoutGame').then((m) => ({ default: m.BreakoutGame })),
)
const AsteroidsGame = lazy(() =>
  import('./asteroids/AsteroidsGame').then((m) => ({ default: m.AsteroidsGame })),
)
const MissileGame = lazy(() =>
  import('./missile/MissileGame').then((m) => ({ default: m.MissileGame })),
)
const InvadersGame = lazy(() =>
  import('./invaders/InvadersGame').then((m) => ({ default: m.InvadersGame })),
)
const PongGame = lazy(() =>
  import('./pong/PongGame').then((m) => ({ default: m.PongGame })),
)
const SolitaireGame = lazy(() =>
  import('./solitaire/SolitaireGame').then((m) => ({ default: m.SolitaireGame })),
)
const HopperGame = lazy(() =>
  import('./hopper/HopperGame').then((m) => ({ default: m.HopperGame })),
)

const GAMES: {
  id: GameId
  title: string
  blurb: string
  Icon: typeof Gamepad2
  accent: string
  tags: string[]
  cabinet: string
  Comp: ComponentType<GameProps>
}[] = [
  {
    id: 'tetris',
    title: 'Tetris',
    blurb: 'Classic Tetris with hold, next pieces, levels, and line clears.',
    Icon: Squircle,
    accent: '#00c8d4',
    tags: ['Hold', 'Levels', 'Sound'],
    cabinet: 'Tetris',
    Comp: TetrisGame,
  },
  {
    id: 'snake',
    title: 'Snake',
    blurb: 'Neon snake with bonus fruit, obstacles, and walls or wrap mode.',
    Icon: Joystick,
    accent: '#2eb8a0',
    tags: ['Neon', 'Bonus', 'Obstacles'],
    cabinet: 'Snake',
    Comp: SnakeGame,
  },
  {
    id: 'breakout',
    title: 'Breakout',
    blurb: 'Five levels, multi-hit bricks, lives, and power-ups.',
    Icon: Target,
    accent: '#3b6fd4',
    tags: ['Power-ups', 'Laser', '5 levels'],
    cabinet: 'Breakout',
    Comp: BreakoutGame,
  },
  {
    id: 'asteroids',
    title: 'Asteroids',
    blurb: 'Ship, rocks, hyperspace, and the occasional UFO.',
    Icon: Rocket,
    accent: '#7eb6ff',
    tags: ['Vector', 'UFO', 'Wrap'],
    cabinet: 'Asteroids',
    Comp: AsteroidsGame,
  },
  {
    id: 'missile',
    title: 'Missile Defender',
    blurb: 'Defend the cities. Click to intercept incoming missiles.',
    Icon: Crosshair,
    accent: '#e85a2a',
    tags: ['Waves', 'Cities', 'Batteries'],
    cabinet: 'Missile Defender',
    Comp: MissileGame,
  },
  {
    id: 'invaders',
    title: 'Space Invaders',
    blurb: 'Aliens, shields, and a mystery ship across the top.',
    Icon: Orbit,
    accent: '#c45ce0',
    tags: ['Shields', 'UFO', 'Levels'],
    cabinet: 'Space Invaders',
    Comp: InvadersGame,
  },
  {
    id: 'pong',
    title: 'Pong',
    blurb: 'Classic paddle duel vs a crafty AI. Score points on the right.',
    Icon: PanelLeft,
    accent: '#febc2e',
    tags: ['1P vs AI', 'Lives', 'Classic'],
    cabinet: 'Pong',
    Comp: PongGame,
  },
  {
    id: 'hopper',
    title: 'Hopper',
    blurb: 'Cross traffic and water. Reach the far bank for big points.',
    Icon: PersonStanding,
    accent: '#3ecf8e',
    tags: ['Lanes', 'Timing', 'Lives'],
    cabinet: 'Hopper',
    Comp: HopperGame,
  },
  {
    id: 'solitaire',
    title: 'Solitaire',
    blurb: 'Klondike with draw 1 or 3, drag or tap to move, undo, hints and auto-finish.',
    Icon: Spade,
    accent: '#1f9d6b',
    tags: ['Draw 1 / 3', 'Undo', 'Hints'],
    cabinet: 'Solitaire',
    Comp: SolitaireGame,
  },
]

function GameFallback() {
  return (
    <div className="surface surface-loading" aria-busy="true">
      <p className="surface-kicker">Arcade</p>
      <p className="surface-lead">Loading game…</p>
    </div>
  )
}

export function ArcadeSurface() {
  const [game, setGame] = useState<GameId | null>(() => consumeArcadeLaunch())

  const active = GAMES.find((g) => g.id === game)
  if (active) {
    const Comp = active.Comp
    return (
      <Suspense fallback={<GameFallback />}>
        <Comp onBack={() => setGame(null)} />
      </Suspense>
    )
  }

  return (
    <div className="surface arcade-lobby">
      <div className="arcade-lobby-banner">
        <span>JeppOS Arcade</span>
        <em>{GAMES.length} games</em>
      </div>
      <p className="surface-kicker">Games</p>
      <h2>
        <Gamepad2 size={28} strokeWidth={1.75} className="arcade-h2-icon" />
        Choose a game
      </h2>
      <p className="surface-lead">
        Pick a game. Play with the keyboard, or with the on-screen buttons by
        touch, mouse or trackpad. Sound is on by default; mute it with the
        speaker icon. Esc pauses.
      </p>

      <div className="arcade-grid">
        {GAMES.map((g) => {
          const hs = getHighScore(g.id)
          return (
            <button
              key={g.id}
              type="button"
              className="arcade-card"
              style={{ ['--card-accent' as string]: g.accent }}
              onClick={() => {
                unlockAudio()
                sfx.click()
                setGame(g.id)
              }}
            >
              <span className="arcade-card-icon">
                <g.Icon size={28} strokeWidth={1.6} />
              </span>
              <span className="arcade-card-body">
                <strong>{g.title}</strong>
                <em>{g.blurb}</em>
                <span className="arcade-card-tags">
                  {g.tags.map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </span>
                <span className="arcade-card-hs">
                  Best <b>{formatScore(hs)}</b>
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
