import type { ReviewSourceItem } from './review';
import type { OfflineWebSiteEntry } from '../data/offlineWebSites';
import type { VoiceClipEntry } from '../data/voiceClips';
import type { WikiArticleEntry } from '../data/wikiArticles';
import type { ChatSample } from '../data/chatSamples';
import type { RoundMode } from './director';

export interface WikiChallengeItem {
  id: string;
  title: string;
  subtitle: string;
  extract: string;
  isAI: boolean;
  sourceUrl: string | null;
  tell: string | null;
  highlightPhrase: string | null;
  origin: 'wikipedia-live' | 'gemini-live';
}

export interface PhotoRound {
  mode: 'photo';
  roundNumber: number;
  item: ReviewSourceItem;
  timeLimitSec: number;
}

export interface VoiceRound {
  mode: 'voice';
  roundNumber: number;
  clip: VoiceClipEntry;
  /** Clip length + 10 seconds buffer for listening. */
  timeLimitSec: number;
}

export interface ShowdownRound {
  mode: 'showdown';
  roundNumber: number;
  /** Two photos: exactly one is AI (the target to tap) and one is real. */
  left: ReviewSourceItem;
  right: ReviewSourceItem;
  timeLimitSec: number;
}

export interface WebRound {
  mode: 'web';
  roundNumber: number;
  site: OfflineWebSiteEntry;
  timeLimitSec: number;
}

export interface WikiRound {
  mode: 'wiki';
  roundNumber: number;
  article: WikiArticleEntry;
  timeLimitSec: number;
}

export interface ChatRound {
  mode: 'chat';
  roundNumber: number;
  chat: ChatSample & { origin?: 'gemini-live' | 'curated' };
  timeLimitSec: number;
}

export interface CommunityRoundItem {
  id: string;
  ownerId: string;
  authorName: string;
  kind: 'photo' | 'website' | 'wikipedia';
  title: string;
  content: string;
  sourceUrl: string;
  hasMedia: boolean;
  mediaUrl: string;
  mediaDataUrl: string | null;
  isAI: boolean;
  tell: string;
  totalGuesses: number;
  correctGuesses: number;
  wrongGuesses: number;
}

export interface CommunityRound {
  mode: 'community';
  roundNumber: number;
  submission: CommunityRoundItem;
  timeLimitSec: number;
}

export type ArenaRound =
  | PhotoRound
  | VoiceRound
  | ShowdownRound
  | WebRound
  | WikiRound
  | ChatRound
  | CommunityRound;

export interface RoundOutcome {
  mode: RoundMode;
  correct: boolean;
  wasAI: boolean;
  timedOut?: boolean;
  isSure: boolean;
  pointsDelta: number;
  livesDelta: number;
  revealFact: string | null;
  revealUrl: string | null;
  revealUrlLabel: string | null;
  revealTell: string | null;
}

export function pickUnseenFromPool<T extends { id: string }>(
  pool: readonly T[],
  usedIds: Set<string>,
  rng: () => number = Math.random,
): { item: T; wrapped: boolean } {
  const unused = pool.filter((p) => !usedIds.has(p.id));
  const wrapped = unused.length === 0 && usedIds.size > 0;
  const list = unused.length > 0 ? unused : pool;
  if (unused.length === 0) {
    for (const p of pool) usedIds.delete(p.id);
  }
  const chosen = list[Math.floor(rng() * list.length)];
  usedIds.add(chosen.id);
  return { item: chosen, wrapped };
}

/**
 * Picks an unseen item preferring entries closest to targetDifficulty (1=easy, 2=medium, 3=hard).
 * Falls back cleanly across the remaining unseen items and wraps only when the whole pool is exhausted.
 */
export function pickAdaptiveUnseen<T extends { id: string; difficulty?: 1 | 2 | 3 }>(
  pool: readonly T[],
  usedIds: Set<string>,
  targetDifficulty: 1 | 2 | 3,
  rng: () => number = Math.random,
): { item: T; wrapped: boolean } {
  const unused = pool.filter((p) => !usedIds.has(p.id));
  const wrapped = unused.length === 0 && usedIds.size > 0;
  const available = unused.length > 0 ? unused : pool;
  if (unused.length === 0) {
    for (const p of pool) usedIds.delete(p.id);
  }

  let bestDistance = Number.POSITIVE_INFINITY;
  for (const candidate of available) {
    const d = Math.abs((candidate.difficulty ?? 2) - targetDifficulty);
    if (d < bestDistance) bestDistance = d;
  }
  const closest = available.filter(
    (p) => Math.abs((p.difficulty ?? 2) - targetDifficulty) === bestDistance,
  );
  const chosen = closest[Math.floor(rng() * closest.length)];
  usedIds.add(chosen.id);
  return { item: chosen, wrapped };
}

export function pickFromPool<T extends { id: string }>(
  pool: readonly T[],
  usedIds: Set<string>,
  rng: () => number = Math.random,
): T {
  return pickUnseenFromPool(pool, usedIds, rng).item;
}

/**
 * Formats a verified source fact strictly from existing source fields.
 * Returns null if no real capture metadata exists.
 */
export function formatRealPhotoFact(item: ReviewSourceItem): string | null {
  if (item.isAI) return null;
  const parts: string[] = [];
  if (item.capturedAt && item.device) {
    parts.push(`Shot in ${item.capturedAt} on a ${item.device}`);
  } else if (item.capturedAt) {
    parts.push(`Captured in ${item.capturedAt}`);
  } else if (item.device) {
    parts.push(`Captured on a ${item.device}`);
  }
  if (item.author) {
    parts.push(`by ${item.author} (${item.license})`);
  }
  return parts.length > 0 ? parts.join(' ') : null;
}
