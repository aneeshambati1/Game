import type { EvidenceItem } from '../data/items';

export type GuessChoice = 'real' | 'ai';

export type RoundPhase =
  | 'ready'
  | 'scanning'
  | 'stamped'
  | 'gameover'
  | 'empty';

/** Exact round timings from the brief (in milliseconds). */
export const TIMING = {
  scanDurationMs: 450,
  noteDelayMs: 50, // 450ms stamp + 50ms = 500ms note reveal
  rightAdvanceMs: 1600,
  hapticTapMs: 10,
  preloadCount: 2,
  loadTimeoutMs: 3000,
} as const;

export const GAME_CONFIG = {
  maxLives: 3,
  roundLength: 10,
  swipeThresholdPx: 76,
  swipeVelocityThreshold: 0.48, // px per ms
} as const;

export interface GuessResult {
  guess: GuessChoice;
  correct: boolean;
  wasAI: boolean;
  nextScore: number;
  nextLives: number;
  nextBest: number;
  isNewBest: boolean;
  isGameOver: boolean;
}

export interface RunState {
  phase: RoundPhase;
  deck: EvidenceItem[];
  index: number;
  score: number;
  best: number;
  lives: number;
  itemsSeen: number;
  lastGuess: GuessResult | null;
  foolerItem: EvidenceItem | null;
  foolerRound: number | null;
  skippedCount: number;
  hasAnsweredThisRun: boolean;
}

/**
 * Deterministic-compatible Fisher-Yates shuffle.
 * Randomizes order with no alternating pattern a player can learn.
 */
export function shuffleDeck(
  items: readonly EvidenceItem[],
  rng: () => number = Math.random,
): EvidenceItem[] {
  const approved = items.filter((item) => item.approved);
  const copy = approved.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Returns a consistent, subtle evidence-print tilt between -2 and +2 degrees
 * derived from round index only (never from isAI).
 */
const TILT_SEQUENCE = [-1.6, 1.3, -1.0, 1.8, -1.4, 0.9, -1.9, 1.5] as const;

export function getCardTiltDeg(roundIndex: number): number {
  const safe = Math.abs(Math.floor(roundIndex));
  return TILT_SEQUENCE[safe % TILT_SEQUENCE.length];
}

/**
 * Initializes a brand-new run starting directly on Round 1.
 */
export function createInitialRun(
  items: readonly EvidenceItem[],
  bestScore: number,
  rng: () => number = Math.random,
): RunState {
  const deck = shuffleDeck(items, rng);
  return {
    phase: deck.length === 0 ? 'empty' : 'ready',
    deck,
    index: 0,
    score: 0,
    best: Math.max(0, Math.floor(bestScore)),
    lives: GAME_CONFIG.maxLives,
    itemsSeen: 0,
    lastGuess: null,
    foolerItem: null,
    foolerRound: null,
    skippedCount: 0,
    hasAnsweredThisRun: false,
  };
}

/**
 * Evaluates a player's swipe/tap choice against the current item.
 */
export function evaluateGuess(
  item: EvidenceItem,
  guess: GuessChoice,
  currentScore: number,
  currentLives: number,
  currentBest: number,
): GuessResult {
  const guessedAI = guess === 'ai';
  const correct = guessedAI === item.isAI;
  const nextScore = correct ? currentScore + 1 : currentScore;
  const nextLives = correct ? currentLives : Math.max(0, currentLives - 1);
  const isNewBest = nextScore > currentBest;
  const nextBest = isNewBest ? nextScore : currentBest;

  return {
    guess,
    correct,
    wasAI: item.isAI,
    nextScore,
    nextLives,
    nextBest,
    isNewBest,
    isGameOver: nextLives === 0,
  };
}

/**
 * Locks the current round with a guess result before stamp/advance animation plays.
 */
export function applyGuess(state: RunState, guess: GuessChoice): RunState {
  if (state.phase !== 'ready') return state;
  const current = state.deck[state.index];
  if (!current) return { ...state, phase: 'empty' };

  const result = evaluateGuess(
    current,
    guess,
    state.score,
    state.lives,
    state.best,
  );

  return {
    ...state,
    phase: 'scanning',
    score: result.nextScore,
    lives: result.nextLives,
    best: result.nextBest,
    itemsSeen: state.itemsSeen + 1,
    lastGuess: result,
    foolerItem: result.isGameOver ? current : state.foolerItem,
    foolerRound: result.isGameOver ? state.index + 1 : state.foolerRound,
    hasAnsweredThisRun: true,
  };
}

/**
 * Moves from 'scanning' (0-450ms) to 'stamped' (450ms+).
 */
export function finishScan(state: RunState): RunState {
  if (state.phase !== 'scanning') return state;
  return { ...state, phase: 'stamped' };
}

/**
 * Advances after the stamp reveal:
 * - If the fatal guess was wrong, enters 'gameover' (Case File).
 * - If deck is exhausted, enters 'empty'.
 * - Otherwise moves to next item in 'ready' phase.
 */
export function advanceRound(state: RunState): RunState {
  if (state.phase !== 'stamped') return state;
  if (state.lastGuess?.isGameOver) {
    return { ...state, phase: 'gameover' };
  }
  const nextIndex = state.index + 1;
  if (nextIndex >= state.deck.length) {
    return { ...state, phase: 'empty', lastGuess: null };
  }
  return {
    ...state,
    phase: 'ready',
    index: nextIndex,
    lastGuess: null,
  };
}

/**
 * Skips a broken image with no life lost and no score change.
 */
export function skipBrokenItem(state: RunState): RunState {
  if (state.phase !== 'ready') return state;
  const nextIndex = state.index + 1;
  if (nextIndex >= state.deck.length) {
    return {
      ...state,
      phase: 'empty',
      skippedCount: state.skippedCount + 1,
      lastGuess: null,
    };
  }
  return {
    ...state,
    index: nextIndex,
    skippedCount: state.skippedCount + 1,
    lastGuess: null,
  };
}

/**
 * Returns true when a round ends either by finishing all 10 items or running out of lives.
 */
export function isRoundComplete(
  itemsSeen: number,
  lives: number,
  roundLength: number = GAME_CONFIG.roundLength,
): boolean {
  return lives <= 0 || itemsSeen >= roundLength;
}

/**
 * Shows "1 from your best" ONLY when strictly true.
 */
export function isOneFromBest(score: number, best: number): boolean {
  return best > 0 && score === best - 1;
}

/**
 * Resolves a horizontal pointer drag to a guess or null (snap back).
 * Right swipe = REAL, Left swipe = AI.
 */
export function resolveSwipeDirection(
  deltaX: number,
  velocityX: number,
  thresholdPx: number = GAME_CONFIG.swipeThresholdPx,
  velocityThreshold: number = GAME_CONFIG.swipeVelocityThreshold,
): GuessChoice | null {
  if (deltaX >= thresholdPx || velocityX >= velocityThreshold) {
    return 'real';
  }
  if (deltaX <= -thresholdPx || velocityX <= -velocityThreshold) {
    return 'ai';
  }
  return null;
}

/**
 * Returns the next N file URLs to preload (ignoring null placeholders).
 */
export function getPreloadFiles(
  deck: readonly EvidenceItem[],
  currentIndex: number,
  count: number = TIMING.preloadCount,
): string[] {
  const urls: string[] = [];
  for (let offset = 1; offset <= count; offset++) {
    const item = deck[currentIndex + offset];
    if (item && item.file) {
      urls.push(item.file);
    }
  }
  return urls;
}
