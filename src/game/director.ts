export type RoundMode = 'photo' | 'voice' | 'showdown' | 'web' | 'wiki' | 'chat' | 'community';

export const ALL_MODES: readonly RoundMode[] = [
  'photo',
  'voice',
  'showdown',
  'web',
  'wiki',
  'chat',
  'community',
] as const;

export const MODE_LABELS: Record<RoundMode, string> = {
  photo: 'PHOTO',
  voice: 'VOICE',
  showdown: '2-UP',
  web: 'SITE',
  wiki: 'WIKI',
  chat: 'CHAT',
  community: 'PUBLIC',
};

export interface ModeStats {
  attempts: number;
  correct: number;
  totalResponseMs: number;
  avgResponseMs: number;
  lastSeenRound: number;
}

export interface PlayerPsychProfile {
  byMode: Record<RoundMode, ModeStats>;
  recentModes: RoundMode[];
  totalRounds: number;
  consecutiveWrong: number;
  consecutiveFast: number; // < 1500ms rushing / impulse signal
  consecutiveSlow: number; // > 9000ms hesitation / overthinking signal
  sureAttempts: number;
  sureCorrect: number;
}

export interface DirectorStateInput {
  roundNumber: number; // 1-based next round
  streak: number;
  lives: number;
  hasLiveWikiReady: boolean;
  hasLiveChatReady: boolean;
  hasCommunityReady?: boolean;
}

export type CognitiveState = 'flow' | 'rushing' | 'hesitating' | 'recovering' | 'steady';

const PROFILE_KEY = 'btf_psych_profile_v2';

export function createEmptyProfile(): PlayerPsychProfile {
  const mk = (): ModeStats => ({
    attempts: 0,
    correct: 0,
    totalResponseMs: 0,
    avgResponseMs: 0,
    lastSeenRound: -99,
  });
  return {
    byMode: {
      photo: mk(),
      voice: mk(),
      showdown: mk(),
      web: mk(),
      wiki: mk(),
      chat: mk(),
      community: mk(),
    },
    recentModes: [],
    totalRounds: 0,
    consecutiveWrong: 0,
    consecutiveFast: 0,
    consecutiveSlow: 0,
    sureAttempts: 0,
    sureCorrect: 0,
  };
}

export function loadPsychProfile(): PlayerPsychProfile {
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return createEmptyProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerPsychProfile>;
    const empty = createEmptyProfile();
    return {
      byMode: { ...empty.byMode, ...(parsed.byMode ?? {}) },
      recentModes: Array.isArray(parsed.recentModes) ? parsed.recentModes.slice(-10) : [],
      totalRounds: Number.isFinite(parsed.totalRounds) ? Number(parsed.totalRounds) : 0,
      consecutiveWrong: Number.isFinite(parsed.consecutiveWrong) ? Number(parsed.consecutiveWrong) : 0,
      consecutiveFast: Number.isFinite(parsed.consecutiveFast) ? Number(parsed.consecutiveFast) : 0,
      consecutiveSlow: Number.isFinite(parsed.consecutiveSlow) ? Number(parsed.consecutiveSlow) : 0,
      sureAttempts: Number.isFinite(parsed.sureAttempts) ? Number(parsed.sureAttempts) : 0,
      sureCorrect: Number.isFinite(parsed.sureCorrect) ? Number(parsed.sureCorrect) : 0,
    };
  } catch {
    return createEmptyProfile();
  }
}

export function savePsychProfile(profile: PlayerPsychProfile): void {
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage failures silently
  }
}

export function recordRoundOutcome(
  profile: PlayerPsychProfile,
  mode: RoundMode,
  correct: boolean,
  responseMs: number,
  roundNumber: number,
  isSure = false,
): PlayerPsychProfile {
  const prev = profile.byMode[mode];
  const clampedMs = Math.max(250, Math.min(30000, Math.round(responseMs)));
  const attempts = prev.attempts + 1;
  const totalResponseMs = prev.totalResponseMs + clampedMs;

  return {
    byMode: {
      ...profile.byMode,
      [mode]: {
        attempts,
        correct: prev.correct + (correct ? 1 : 0),
        totalResponseMs,
        avgResponseMs: Math.round(totalResponseMs / attempts),
        lastSeenRound: roundNumber,
      },
    },
    recentModes: [...profile.recentModes.slice(-9), mode],
    totalRounds: profile.totalRounds + 1,
    consecutiveWrong: correct ? 0 : profile.consecutiveWrong + 1,
    consecutiveFast: clampedMs < 1500 ? profile.consecutiveFast + 1 : 0,
    consecutiveSlow: clampedMs > 9000 ? profile.consecutiveSlow + 1 : 0,
    sureAttempts: profile.sureAttempts + (isSure ? 1 : 0),
    sureCorrect: profile.sureCorrect + (isSure && correct ? 1 : 0),
  };
}

/**
 * Computes boredom, reading fatigue, frustration, and hesitation risk signals in [0, 1].
 */
export function computePsychSignals(
  profile: PlayerPsychProfile,
  lives: number,
  streak = 0,
): {
  boredomRisk: number;
  fatigueRisk: number;
  frustrationRisk: number;
  hesitationRisk: number;
  state: CognitiveState;
} {
  const recent = profile.recentModes.slice(-3);
  const readingCount = recent.filter((m) => m === 'wiki' || m === 'web' || m === 'chat').length;

  const boredomRisk = Math.min(
    1,
    (profile.consecutiveFast >= 2 ? 0.55 : profile.consecutiveFast * 0.25) +
      (recent.length >= 2 && recent[recent.length - 1] === recent[recent.length - 2] ? 0.45 : 0),
  );

  const fatigueRisk = Math.min(1, readingCount >= 2 ? 0.8 : readingCount * 0.25);

  const frustrationRisk = Math.min(
    1,
    (profile.consecutiveWrong >= 2 ? 0.65 : profile.consecutiveWrong * 0.25) +
      (lives === 1 ? 0.35 : 0),
  );

  const hesitationRisk = Math.min(
    1,
    profile.consecutiveSlow >= 2 ? 0.8 : profile.consecutiveSlow * 0.4,
  );

  let state: CognitiveState = 'steady';
  if (profile.consecutiveWrong >= 2 || (lives === 1 && profile.consecutiveWrong >= 1)) {
    state = 'recovering';
  } else if (profile.consecutiveFast >= 2 && profile.consecutiveWrong >= 1) {
    state = 'rushing';
  } else if (hesitationRisk >= 0.75) {
    state = 'hesitating';
  } else if (streak >= 3) {
    state = 'flow';
  }

  return { boredomRisk, fatigueRisk, frustrationRisk, hesitationRisk, state };
}

/**
 * Returns a single short real-time coaching cue when genuinely warranted by player behavior.
 */
export function getPsychHint(
  profile: PlayerPsychProfile,
  lives: number,
  streak: number,
): string | null {
  const { state } = computePsychSignals(profile, lives, streak);
  if (state === 'rushing') return 'Slow down a beat—check one detail first.';
  if (state === 'hesitating') return 'Trust your first glance on the next print.';
  if (state === 'recovering' && lives === 1) return 'Last life. Skip 2× unless you are certain.';
  if (state === 'flow' && streak >= 4 && profile.sureAttempts === 0) {
    return 'Hot streak—hold a button 0.6s for 2× stakes.';
  }
  return null;
}

export function isLongMode(mode: RoundMode): boolean {
  return mode === 'wiki' || mode === 'web';
}

/**
 * Selects target item difficulty (1=easy, 2=medium, 3=hard) strictly from recent performance.
 */
export function getTargetDifficulty(
  streak: number,
  wrongStreak: number,
  lifetimeAttempts: number,
  lifetimeCorrect: number,
): 1 | 2 | 3 {
  const acc = lifetimeAttempts > 0 ? lifetimeCorrect / lifetimeAttempts : 0.6;
  if (wrongStreak >= 2 || (lifetimeAttempts >= 4 && acc < 0.45)) return 1;
  if (streak >= 3 || (lifetimeAttempts >= 6 && acc >= 0.78)) return 3;
  return 2;
}

/**
 * Selects the next challenge mode with high-variety showcase pacing:
 * - Round 1: photo (instant landing round)
 * - Round 2: voice (audio evidence check)
 * - Round 3: web (60s interactive sandboxed website)
 * - Round 4: showdown (2-up photo comparison)
 * - Round 5: wiki (40s encyclopedic script + key photo)
 * - Rounds 6+: weighted adaptive mix across all modes (never repeats back-to-back, never adjacent long rounds)
 */
export function selectNextMode(
  profile: PlayerPsychProfile,
  input: DirectorStateInput,
  rng: () => number = Math.random,
): RoundMode {
  const {
    roundNumber,
    streak,
    lives,
    hasCommunityReady = false,
  } = input;
  const lastMode = profile.recentModes[profile.recentModes.length - 1] ?? null;

  // Showcase every core mode early so players experience Voice, Site, 2-Up, and Wiki immediately
  if (roundNumber === 1) return 'photo';
  if (roundNumber === 2) return 'voice';
  if (roundNumber === 3) return 'web';
  if (roundNumber === 4) return 'showdown';
  if (roundNumber === 5) return 'wiki';

  const { boredomRisk, fatigueRisk, frustrationRisk, hesitationRisk } = computePsychSignals(
    profile,
    lives,
    streak,
  );

  // Never put a long round immediately after another long round (note: Round 5 is wiki so Round 6 blocks long)
  const blockLongMode =
    (lastMode !== null && isLongMode(lastMode)) || roundNumber === 6;

  const scores: Record<RoundMode, number> = {
    photo: 0.95,
    voice: 1.15,
    showdown: 1.1,
    web: blockLongMode ? 0.0 : 1.05,
    wiki: blockLongMode ? 0.0 : 1.05,
    chat: 1.05,
    community: hasCommunityReady ? 1.25 : 0.0,
  };

  if (lastMode) {
    scores[lastMode] = -100;
  }

  // Novelty boost: modes unseen recently get priority
  for (const mode of ALL_MODES) {
    if (scores[mode] <= 0) continue;
    const gap = Math.min(6, Math.max(0, roundNumber - profile.byMode[mode].lastSeenRound));
    scores[mode] += gap * 0.28;
  }

  // Reading fatigue or hesitation -> palate-cleansing visual rounds
  if (fatigueRisk >= 0.6 || hesitationRisk >= 0.75) {
    scores.photo += 1.4;
    scores.showdown += 1.5;
    scores.wiki *= 0.25;
    scores.web *= 0.55;
    scores.chat *= 0.45;
  }

  // Frustration recovery -> high-agency fair comparison
  if (frustrationRisk >= 0.6) {
    scores.showdown += 1.15;
    scores.photo += 0.9;
    scores.wiki *= 0.45;
  }

  // Boredom / rushing -> pattern-interrupt interactive modes
  if (boredomRisk >= 0.5) {
    if (!blockLongMode) {
      scores.web += 1.1;
      scores.wiki += 1.1;
    }
    scores.showdown += 1.0;
    if (hasCommunityReady) scores.community += 1.1;
    scores.chat += 0.9;
    scores.photo *= 0.4;
  }

  // Flow state (hot streak) -> raise stakes with richer modes
  if (streak >= 3) {
    if (!blockLongMode) {
      scores.web += 0.4;
      scores.wiki += 0.4;
    }
    scores.chat += 0.35;
    if (hasCommunityReady) scores.community += 0.5;
  }

  const candidates = ALL_MODES.filter((m) => scores[m] > 0);
  if (candidates.length === 0) return lastMode === 'photo' ? 'showdown' : 'photo';

  const totalWeight = candidates.reduce((sum, m) => sum + scores[m], 0);
  let pick = rng() * totalWeight;
  for (const mode of candidates) {
    pick -= scores[mode];
    if (pick <= 0) return mode;
  }
  return candidates[candidates.length - 1];
}

export interface BlindSpotInsight {
  strongestMode: { mode: RoundMode; pct: number } | null;
  weakestMode: { mode: RoundMode; pct: number } | null;
  archetype: string;
  calibrationNote: string | null;
  modesPlayed: Array<{ mode: RoundMode; attempts: number; correct: number; pct: number; avgSec: string }>;
}

/**
 * Generates an honest behavioral summary strictly from observed run data.
 */
export function buildBlindSpotInsight(
  runStats: Record<RoundMode, { attempts: number; correct: number; totalMs: number }>,
  sureStats?: { attempts: number; correct: number },
): BlindSpotInsight {
  const modesPlayed = ALL_MODES
    .filter((m) => runStats[m].attempts > 0)
    .map((m) => {
      const s = runStats[m];
      const pct = Math.round((s.correct / s.attempts) * 100);
      const avgSec = (s.totalMs / s.attempts / 1000).toFixed(1);
      return { mode: m, attempts: s.attempts, correct: s.correct, pct, avgSec };
    });

  if (modesPlayed.length === 0) {
    return {
      strongestMode: null,
      weakestMode: null,
      archetype: 'Warming Up',
      calibrationNote: null,
      modesPlayed: [],
    };
  }

  const totalAttempts = modesPlayed.reduce((s, m) => s + m.attempts, 0);
  const totalCorrect = modesPlayed.reduce((s, m) => s + m.correct, 0);
  const totalMs = ALL_MODES.reduce((s, m) => s + runStats[m].totalMs, 0);
  const overallAcc = totalCorrect / totalAttempts;
  const avgMs = totalMs / totalAttempts;

  let archetype = 'Balanced Eye';
  if (overallAcc >= 0.78 && avgMs <= 4500) archetype = 'Pattern Hawk';
  else if (avgMs < 2400 && overallAcc < 0.6) archetype = 'Speed Reader';
  else if (avgMs >= 7000 && overallAcc >= 0.6) archetype = 'Calm Analyst';
  else if (overallAcc < 0.45) archetype = 'Gut Guesser';
  else if (modesPlayed.length >= 4 && overallAcc >= 0.65) archetype = 'Forensic Skeptic';

  let calibrationNote: string | null = null;
  if (sureStats && sureStats.attempts > 0) {
    const surePct = Math.round((sureStats.correct / sureStats.attempts) * 100);
    if (surePct >= 75) {
      calibrationNote = `2× confidence sharp: ${sureStats.correct}/${sureStats.attempts} hit (${surePct}%).`;
    } else if (surePct < 50) {
      calibrationNote = `2× confidence ran hot: ${sureStats.correct}/${sureStats.attempts} hit (${surePct}%).`;
    } else {
      calibrationNote = `2× bets: ${sureStats.correct}/${sureStats.attempts} hit (${surePct}%).`;
    }
  }

  const sorted = modesPlayed.slice().sort((a, b) => b.pct - a.pct || b.attempts - a.attempts);
  const strongest = sorted[0];
  const weakest = sorted.length > 1 ? sorted[sorted.length - 1] : null;

  return {
    strongestMode: { mode: strongest.mode, pct: strongest.pct },
    weakestMode: weakest && weakest.pct < strongest.pct ? { mode: weakest.mode, pct: weakest.pct } : null,
    archetype,
    calibrationNote,
    modesPlayed,
  };
}

/**
 * Picks a non-repeating line from a pool inside the current run.
 */
export function pickNonRepeatingLine(
  pool: readonly string[],
  usedIndices: Set<number>,
  rng: () => number = Math.random,
): string {
  if (pool.length === 0) return '';
  if (usedIndices.size >= pool.length) usedIndices.clear();
  const available: number[] = [];
  for (let i = 0; i < pool.length; i++) {
    if (!usedIndices.has(i)) available.push(i);
  }
  const idx = available[Math.floor(rng() * available.length)];
  usedIndices.add(idx);
  return pool[idx];
}
