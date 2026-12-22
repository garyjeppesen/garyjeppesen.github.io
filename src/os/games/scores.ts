export type GameId =
  | 'tetris'
  | 'snake'
  | 'breakout'
  | 'asteroids'
  | 'missile'
  | 'invaders'
  | 'pong'
  | 'hopper'
  | 'solitaire'

export type ScoreEntry = {
  initials: string
  score: number
  at: number
}

const BOARD_KEY = 'jeppos.arcade.board.'
const LEGACY_KEY = 'jeppos.arcade.hs.'
const LAST_INITIALS_KEY = 'jeppos.arcade.initials'
export const BOARD_SIZE = 5

export const GAME_LABELS: Record<GameId, string> = {
  tetris: 'Tetris',
  snake: 'Snake',
  breakout: 'Breakout',
  asteroids: 'Asteroids',
  missile: 'Missile',
  invaders: 'Invaders',
  pong: 'Pong',
  hopper: 'Hopper',
  solitaire: 'Solitaire',
}

export const ALL_GAME_IDS = Object.keys(GAME_LABELS) as GameId[]

function normalizeInitials(raw: string): string {
  const cleaned = raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 3)
  return (cleaned + 'AAA').slice(0, 3)
}

export function getLastInitials(): string {
  try {
    return normalizeInitials(localStorage.getItem(LAST_INITIALS_KEY) ?? 'AAA')
  } catch {
    return 'AAA'
  }
}

export function setLastInitials(initials: string) {
  try {
    localStorage.setItem(LAST_INITIALS_KEY, normalizeInitials(initials))
  } catch {
    /* ignore */
  }
}

function readRawBoard(game: GameId): ScoreEntry[] {
  try {
    const raw = localStorage.getItem(BOARD_KEY + game)
    if (raw) {
      const parsed = JSON.parse(raw) as ScoreEntry[]
      if (Array.isArray(parsed)) {
        return parsed
          .filter(
            (e) =>
              e &&
              typeof e.score === 'number' &&
              typeof e.initials === 'string',
          )
          .map((e) => ({
            initials: normalizeInitials(e.initials),
            score: Math.max(0, Math.floor(e.score)),
            at: typeof e.at === 'number' ? e.at : 0,
          }))
          .sort((a, b) => b.score - a.score || a.at - b.at)
          .slice(0, BOARD_SIZE)
      }
    }
  } catch {
    /* fall through */
  }

  // Migrate legacy single high-score number → board row
  try {
    const legacy = Number(localStorage.getItem(LEGACY_KEY + game) ?? '0')
    if (Number.isFinite(legacy) && legacy > 0) {
      const migrated: ScoreEntry[] = [
        { initials: '???', score: Math.floor(legacy), at: 0 },
      ]
      writeBoard(game, migrated)
      localStorage.removeItem(LEGACY_KEY + game)
      return migrated
    }
  } catch {
    /* ignore */
  }
  return []
}

function writeBoard(game: GameId, board: ScoreEntry[]) {
  try {
    localStorage.setItem(BOARD_KEY + game, JSON.stringify(board.slice(0, BOARD_SIZE)))
  } catch {
    /* ignore */
  }
}

export function getBoard(game: GameId): ScoreEntry[] {
  return readRawBoard(game)
}

export function getHighScore(game: GameId): number {
  return getBoard(game)[0]?.score ?? 0
}

export function qualifiesForBoard(game: GameId, score: number): boolean {
  const n = Math.max(0, Math.floor(score))
  if (n <= 0) return false
  const board = getBoard(game)
  if (board.length < BOARD_SIZE) return true
  return n > board[board.length - 1].score
}

export function submitScore(
  game: GameId,
  score: number,
  initials: string,
): ScoreEntry[] {
  const entry: ScoreEntry = {
    initials: normalizeInitials(initials),
    score: Math.max(0, Math.floor(score)),
    at: Date.now(),
  }
  setLastInitials(entry.initials)
  const next = [...getBoard(game), entry]
    .sort((a, b) => b.score - a.score || a.at - b.at)
    .slice(0, BOARD_SIZE)
  writeBoard(game, next)
  return next
}

/** @deprecated prefer submitScore — kept for call-site migration */
export function setHighScore(game: GameId, score: number): number {
  const n = Math.max(0, Math.floor(score))
  if (!qualifiesForBoard(game, n)) return getHighScore(game)
  // Don't invent initials — store under ??? until player enters them
  const board = getBoard(game)
  if (board.some((e) => e.score === n && e.initials === '???')) {
    return getHighScore(game)
  }
  writeBoard(game, [...board, { initials: '???', score: n, at: Date.now() }]
    .sort((a, b) => b.score - a.score || a.at - b.at)
    .slice(0, BOARD_SIZE))
  return getHighScore(game)
}

export function formatScore(n: number): string {
  return Math.max(0, Math.floor(n)).toLocaleString('en-US')
}

export function getBestHighScore(): {
  game: GameId | null
  label: string
  score: number
} {
  let best: { game: GameId | null; label: string; score: number } = {
    game: null,
    label: '',
    score: 0,
  }
  for (const game of ALL_GAME_IDS) {
    const score = getHighScore(game)
    if (score > best.score) {
      best = { game, label: GAME_LABELS[game], score }
    }
  }
  return best
}

export function isGameId(v: string | null | undefined): v is GameId {
  return !!v && (ALL_GAME_IDS as string[]).includes(v)
}

export function countGamesWithScores(): number {
  return ALL_GAME_IDS.filter((id) => getHighScore(id) > 0).length
}

export const ARCADE_LAUNCH_KEY = 'jeppos.arcade.launch'

export function setArcadeLaunch(game: GameId) {
  try {
    sessionStorage.setItem(ARCADE_LAUNCH_KEY, game)
  } catch {
    /* ignore */
  }
}

export function consumeArcadeLaunch(): GameId | null {
  try {
    const v = sessionStorage.getItem(ARCADE_LAUNCH_KEY)
    sessionStorage.removeItem(ARCADE_LAUNCH_KEY)
    return isGameId(v) ? v : null
  } catch {
    return null
  }
}
