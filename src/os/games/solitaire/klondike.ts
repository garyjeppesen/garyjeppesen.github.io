// Klondike solitaire rules, kept free of React so they can be tested on their own.

export type Suit = 'S' | 'H' | 'D' | 'C'
export type Card = { id: string; suit: Suit; rank: number; up: boolean }

/** Where a card sits: the stock, the waste, a foundation (0-3) or a tableau column (0-6). */
export type PileRef =
  | { kind: 'stock' }
  | { kind: 'waste' }
  | { kind: 'foundation'; index: number }
  | { kind: 'tableau'; index: number }

export type DrawMode = 1 | 3

export type Game = {
  stock: Card[]
  waste: Card[]
  foundations: Card[][]
  tableau: Card[][]
  drawMode: DrawMode
  score: number
  moves: number
  /** Times the waste was turned back into the stock. */
  passes: number
  /** A card moved since the last recycle (used to spot a dead game). */
  movedSincePass: boolean
  seed: number
}

export const SUITS: Suit[] = ['S', 'H', 'D', 'C']
export const SUIT_GLYPH: Record<Suit, string> = { S: '♠', H: '♥', D: '♦', C: '♣' }
export const RANK_LABEL = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']

export const isRed = (s: Suit) => s === 'H' || s === 'D'

// Standard (Windows-style) scoring.
export const POINTS = {
  wasteToTableau: 5,
  toFoundation: 10,
  revealCard: 5,
  foundationToTableau: -15,
  recycleDraw1: -100,
  recycleDraw3: -20,
}

/** Small seeded PRNG so a deal number always gives the same deal. */
function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function newSeed() {
  return Math.floor(Math.random() * 999_999) + 1
}

export function deal(seed: number, drawMode: DrawMode): Game {
  const rand = mulberry32(seed)
  const deck: Card[] = []
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank++) deck.push({ id: `${suit}${rank}`, suit, rank, up: false })
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  const tableau: Card[][] = []
  for (let col = 0; col < 7; col++) {
    const pile = deck.splice(0, col + 1)
    pile[pile.length - 1].up = true
    tableau.push(pile)
  }
  return {
    stock: deck,
    waste: [],
    foundations: [[], [], [], []],
    tableau,
    drawMode,
    score: 0,
    moves: 0,
    passes: 0,
    movedSincePass: false,
    seed,
  }
}

export function clone(g: Game): Game {
  return {
    ...g,
    stock: g.stock.map((c) => ({ ...c })),
    waste: g.waste.map((c) => ({ ...c })),
    foundations: g.foundations.map((p) => p.map((c) => ({ ...c }))),
    tableau: g.tableau.map((p) => p.map((c) => ({ ...c }))),
  }
}

export function pileOf(g: Game, ref: PileRef): Card[] {
  switch (ref.kind) {
    case 'stock':
      return g.stock
    case 'waste':
      return g.waste
    case 'foundation':
      return g.foundations[ref.index]
    case 'tableau':
      return g.tableau[ref.index]
  }
}

export function samePile(a: PileRef, b: PileRef) {
  return a.kind === b.kind && ('index' in a ? a.index : -1) === ('index' in b ? b.index : -1)
}

/** Find which pile a card is in and its position there. */
export function locate(g: Game, id: string): { ref: PileRef; pos: number } | null {
  const check = (ref: PileRef) => {
    const pos = pileOf(g, ref).findIndex((c) => c.id === id)
    return pos >= 0 ? { ref, pos } : null
  }
  return (
    check({ kind: 'stock' }) ??
    check({ kind: 'waste' }) ??
    [0, 1, 2, 3].map((index) => check({ kind: 'foundation', index })).find(Boolean) ??
    [0, 1, 2, 3, 4, 5, 6].map((index) => check({ kind: 'tableau', index })).find(Boolean) ??
    null
  )
}

/** The cards that would be picked up by grabbing the card at `pos` in `ref`, or null if it can't be grabbed. */
export function grabbable(g: Game, ref: PileRef, pos: number): Card[] | null {
  const pile = pileOf(g, ref)
  if (pos < 0 || pos >= pile.length) return null
  if (ref.kind === 'stock') return null
  // Only the top card of the waste or a foundation can move.
  if (ref.kind === 'waste' || ref.kind === 'foundation') {
    return pos === pile.length - 1 ? [pile[pos]] : null
  }
  const run = pile.slice(pos)
  if (!run[0].up) return null
  for (let i = 1; i < run.length; i++) {
    const a = run[i - 1]
    const b = run[i]
    if (!b.up || b.rank !== a.rank - 1 || isRed(a.suit) === isRed(b.suit)) return null
  }
  return run
}

export function canDrop(g: Game, cards: Card[], to: PileRef): boolean {
  if (cards.length === 0) return false
  const lead = cards[0]
  if (to.kind === 'foundation') {
    if (cards.length !== 1) return false
    const pile = g.foundations[to.index]
    const top = pile[pile.length - 1]
    if (!top) return lead.rank === 1
    return top.suit === lead.suit && lead.rank === top.rank + 1
  }
  if (to.kind === 'tableau') {
    const pile = g.tableau[to.index]
    const top = pile[pile.length - 1]
    if (!top) return lead.rank === 13
    return top.up && top.rank === lead.rank + 1 && isRed(top.suit) !== isRed(lead.suit)
  }
  return false
}

/** Move cards and apply scoring. Returns a new game, or null if the move is illegal. */
export function move(g: Game, from: PileRef, pos: number, to: PileRef): Game | null {
  if (samePile(from, to)) return null
  const cards = grabbable(g, from, pos)
  if (!cards || !canDrop(g, cards, to)) return null
  const next = clone(g)
  const src = pileOf(next, from)
  const moved = src.splice(pos, cards.length)
  pileOf(next, to).push(...moved)

  if (to.kind === 'foundation') next.score += POINTS.toFoundation
  else if (from.kind === 'waste') next.score += POINTS.wasteToTableau
  else if (from.kind === 'foundation') next.score += POINTS.foundationToTableau

  if (from.kind === 'tableau') {
    const top = src[src.length - 1]
    if (top && !top.up) {
      top.up = true
      next.score += POINTS.revealCard
    }
  }
  next.score = Math.max(0, next.score)
  next.moves += 1
  next.movedSincePass = true
  return next
}

/** Turn cards from the stock, or recycle the waste when the stock is empty. */
export function draw(g: Game): Game | null {
  if (g.stock.length === 0 && g.waste.length === 0) return null
  const next = clone(g)
  if (next.stock.length === 0) {
    next.stock = next.waste.reverse().map((c) => ({ ...c, up: false }))
    next.waste = []
    next.passes += 1
    // Draw-3 traditionally allows a few free passes before the penalty.
    const penalty =
      next.drawMode === 1 ? POINTS.recycleDraw1 : next.passes > 3 ? POINTS.recycleDraw3 : 0
    next.score = Math.max(0, next.score + penalty)
    next.movedSincePass = false
  } else {
    const n = Math.min(next.drawMode, next.stock.length)
    for (let i = 0; i < n; i++) {
      const c = next.stock.pop()!
      c.up = true
      next.waste.push(c)
    }
  }
  next.moves += 1
  return next
}

/** Best destination for a tap: foundation first, then a tableau column. */
export function autoTarget(g: Game, from: PileRef, pos: number): PileRef | null {
  const cards = grabbable(g, from, pos)
  if (!cards) return null
  if (cards.length === 1 && from.kind !== 'foundation') {
    for (let i = 0; i < 4; i++) {
      const to: PileRef = { kind: 'foundation', index: i }
      if (canDrop(g, cards, to)) return to
    }
  }
  // Prefer building on a card over filling an empty column, and don't shuffle a
  // king (or a run led by one) from one empty-based column to another.
  const movingWholeColumnKing = from.kind === 'tableau' && pos === 0 && cards[0].rank === 13
  let empty: PileRef | null = null
  for (let i = 0; i < 7; i++) {
    const to: PileRef = { kind: 'tableau', index: i }
    if (samePile(from, to) || !canDrop(g, cards, to)) continue
    if (g.tableau[i].length === 0) {
      if (!empty && !movingWholeColumnKing) empty = to
      continue
    }
    return to
  }
  return empty
}

export type Hint =
  | { type: 'move'; cardId: string; from: PileRef; pos: number; to: PileRef }
  | { type: 'draw' }
  | null

/** A useful legal move, or a suggestion to draw, or null when nothing helps. */
export function findHint(g: Game): Hint {
  const sources: { ref: PileRef; pos: number }[] = []
  for (let i = 0; i < 7; i++) {
    const pile = g.tableau[i]
    for (let p = 0; p < pile.length; p++) if (pile[p].up) sources.push({ ref: { kind: 'tableau', index: i }, pos: p })
  }
  if (g.waste.length) sources.push({ ref: { kind: 'waste' }, pos: g.waste.length - 1 })

  // 1) anything to a foundation
  for (const s of sources) {
    const cards = grabbable(g, s.ref, s.pos)
    if (!cards || cards.length !== 1) continue
    for (let f = 0; f < 4; f++) {
      const to: PileRef = { kind: 'foundation', index: f }
      if (canDrop(g, cards, to)) return { type: 'move', cardId: cards[0].id, from: s.ref, pos: s.pos, to }
    }
  }
  // 2) tableau moves that reveal a card or empty a column for a king; waste to tableau
  for (const s of sources) {
    const cards = grabbable(g, s.ref, s.pos)
    if (!cards) continue
    const pile = pileOf(g, s.ref)
    const revealsOrUseful =
      s.ref.kind === 'waste' ||
      (s.ref.kind === 'tableau' && s.pos > 0 && !pile[s.pos - 1].up)
    if (!revealsOrUseful) continue
    for (let t = 0; t < 7; t++) {
      const to: PileRef = { kind: 'tableau', index: t }
      if (samePile(s.ref, to) || !canDrop(g, cards, to)) continue
      return { type: 'move', cardId: cards[0].id, from: s.ref, pos: s.pos, to }
    }
  }
  // 3) a king from a buried spot into an empty column
  for (const s of sources) {
    const cards = grabbable(g, s.ref, s.pos)
    if (!cards || cards[0].rank !== 13 || (s.ref.kind === 'tableau' && s.pos === 0)) continue
    for (let t = 0; t < 7; t++) {
      if (g.tableau[t].length) continue
      const to: PileRef = { kind: 'tableau', index: t }
      return { type: 'move', cardId: cards[0].id, from: s.ref, pos: s.pos, to }
    }
  }
  if (g.stock.length || g.waste.length) return { type: 'draw' }
  return null
}

export function isWon(g: Game) {
  return g.foundations.every((p) => p.length === 13)
}

/** Every remaining card is face up with nothing left in the stock: the rest can play itself. */
export function canAutoFinish(g: Game) {
  return g.stock.length === 0 && g.waste.length === 0 && g.tableau.every((p) => p.every((c) => c.up)) && !isWon(g)
}

/** One automatic step toward the foundations (lowest card first). */
export function autoStep(g: Game): Game | null {
  let best: { from: PileRef; pos: number; to: PileRef; rank: number } | null = null
  const consider = (from: PileRef) => {
    const pile = pileOf(g, from)
    if (!pile.length) return
    const pos = pile.length - 1
    for (let f = 0; f < 4; f++) {
      const to: PileRef = { kind: 'foundation', index: f }
      if (canDrop(g, [pile[pos]], to) && (!best || pile[pos].rank < best.rank)) {
        best = { from, pos, to, rank: pile[pos].rank }
      }
    }
  }
  consider({ kind: 'waste' })
  for (let i = 0; i < 7; i++) consider({ kind: 'tableau', index: i })
  if (!best) return null
  const b = best as { from: PileRef; pos: number; to: PileRef }
  return move(g, b.from, b.pos, b.to)
}

/**
 * True when nothing can make progress: no useful move on the table, and a dry run
 * through one full cycle of the stock never turns up a playable card.
 */
export function isStuck(g: Game) {
  if (isWon(g)) return false
  const hint = findHint(g)
  if (hint === null) return true
  if (hint.type === 'move') return false
  return !cycleHasPlay(g)
}

function topPlayable(g: Game) {
  const c = g.waste[g.waste.length - 1]
  if (!c) return false
  for (let f = 0; f < 4; f++) if (canDrop(g, [c], { kind: 'foundation', index: f })) return true
  for (let t = 0; t < 7; t++) if (canDrop(g, [c], { kind: 'tableau', index: t })) return true
  return false
}

function cycleHasPlay(g: Game) {
  let x: Game | null = g
  const limit = (g.stock.length + g.waste.length) * 2 + 4
  for (let i = 0; i < limit && x; i++) {
    if (topPlayable(x)) return true
    x = draw(x)
  }
  return false
}

/** Windows-style time bonus for a win. */
export function timeBonus(seconds: number) {
  return seconds > 30 ? Math.round(700_000 / seconds) : 0
}
