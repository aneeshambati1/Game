const BEST_SCORE_KEY = 'btf_best_score_v1';
const DEVICE_HISTORY_KEY = 'btf_device_history_v1';
const MAX_SEEN_IDS = 300;

export interface DeviceHistory {
  seenPhotos: string[];
  seenVoice: string[];
  seenWiki: string[];
  seenSites: string[];
  seenChats: string[];
  seenCommunity: string[];
  lifetimeRounds: number;
  lifetimeAttempts: number;
  lifetimeCorrect: number;
}

export interface RankInfo {
  tier: string;
  accuracyPct: number;
  progressPct: number;
  nextHint: string;
}

export function createEmptyDeviceHistory(): DeviceHistory {
  return {
    seenPhotos: [],
    seenVoice: [],
    seenWiki: [],
    seenSites: [],
    seenChats: [],
    seenCommunity: [],
    lifetimeRounds: 0,
    lifetimeAttempts: 0,
    lifetimeCorrect: 0,
  };
}

function sanitizeIdList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((v): v is string => typeof v === 'string' && v.length > 0).slice(-MAX_SEEN_IDS);
}

/**
 * Safely reads the saved best score from localStorage.
 * Always wrapped in try/catch for private browsing or restricted WebViews.
 */
export function loadBestScore(): number {
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_KEY);
    if (raw === null) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

/**
 * Safely writes the saved best score to localStorage.
 */
export function saveBestScore(value: number): void {
  try {
    if (!Number.isFinite(value) || value < 0) return;
    window.localStorage.setItem(BEST_SCORE_KEY, String(Math.floor(value)));
  } catch {
    // Ignore storage quota or privacy-mode failures silently.
  }
}

/**
 * Loads compact device-local history (seen item IDs across reloads + lifetime counts).
 */
export function loadDeviceHistory(): DeviceHistory {
  try {
    const raw = window.localStorage.getItem(DEVICE_HISTORY_KEY);
    if (!raw) return createEmptyDeviceHistory();
    const parsed = JSON.parse(raw) as Partial<DeviceHistory>;
    return {
      seenPhotos: sanitizeIdList(parsed.seenPhotos),
      seenVoice: sanitizeIdList(parsed.seenVoice),
      seenWiki: sanitizeIdList(parsed.seenWiki),
      seenSites: sanitizeIdList(parsed.seenSites),
      seenChats: sanitizeIdList(parsed.seenChats),
      seenCommunity: sanitizeIdList(parsed.seenCommunity),
      lifetimeRounds: Number.isFinite(parsed.lifetimeRounds) ? Math.max(0, Math.floor(Number(parsed.lifetimeRounds))) : 0,
      lifetimeAttempts: Number.isFinite(parsed.lifetimeAttempts) ? Math.max(0, Math.floor(Number(parsed.lifetimeAttempts))) : 0,
      lifetimeCorrect: Number.isFinite(parsed.lifetimeCorrect) ? Math.max(0, Math.floor(Number(parsed.lifetimeCorrect))) : 0,
    };
  } catch {
    return createEmptyDeviceHistory();
  }
}

/**
 * Persists compact device-local history safely in localStorage.
 */
export function saveDeviceHistory(history: DeviceHistory): void {
  try {
    const compact: DeviceHistory = {
      seenPhotos: history.seenPhotos.slice(-MAX_SEEN_IDS),
      seenVoice: history.seenVoice.slice(-MAX_SEEN_IDS),
      seenWiki: history.seenWiki.slice(-MAX_SEEN_IDS),
      seenSites: history.seenSites.slice(-MAX_SEEN_IDS),
      seenChats: history.seenChats.slice(-MAX_SEEN_IDS),
      seenCommunity: history.seenCommunity.slice(-MAX_SEEN_IDS),
      lifetimeRounds: Math.max(0, Math.floor(history.lifetimeRounds)),
      lifetimeAttempts: Math.max(0, Math.floor(history.lifetimeAttempts)),
      lifetimeCorrect: Math.max(0, Math.floor(history.lifetimeCorrect)),
    };
    window.localStorage.setItem(DEVICE_HISTORY_KEY, JSON.stringify(compact));
  } catch {
    // Ignore storage quota or privacy-mode failures silently.
  }
}

/**
 * Computes an honest rank tier strictly from this device's observed counts.
 * Zero invented percentiles, rankings, or player totals.
 */
export function getRankInfo(lifetimeAttempts: number, lifetimeCorrect: number): RankInfo {
  const attempts = Math.max(0, Math.floor(lifetimeAttempts));
  const correct = Math.max(0, Math.min(attempts, Math.floor(lifetimeCorrect)));
  const accuracyPct = attempts > 0 ? Math.round((correct / attempts) * 100) : 0;

  if (attempts >= 50 && accuracyPct >= 82) {
    return {
      tier: 'Chief Verifier',
      accuracyPct,
      progressPct: 100,
      nextHint: `Top local tier · ${correct}/${attempts} right (${accuracyPct}%)`,
    };
  }
  if (attempts >= 30 && accuracyPct >= 70) {
    const countProg = Math.min(1, attempts / 50);
    const accProg = Math.min(1, accuracyPct / 82);
    return {
      tier: 'Senior Examiner',
      accuracyPct,
      progressPct: Math.round(((countProg + accProg) / 2) * 100),
      nextHint: `Next: Chief Verifier (50 checks & 82% accuracy)`,
    };
  }
  if (attempts >= 15 && accuracyPct >= 55) {
    const countProg = Math.min(1, attempts / 30);
    const accProg = Math.min(1, accuracyPct / 70);
    return {
      tier: 'Lab Analyst',
      accuracyPct,
      progressPct: Math.round(((countProg + accProg) / 2) * 100),
      nextHint: `Next: Senior Examiner (30 checks & 70% accuracy)`,
    };
  }
  if (attempts >= 10) {
    const countProg = Math.min(1, attempts / 15);
    const accProg = Math.min(1, accuracyPct / 55);
    return {
      tier: 'Bench Tech',
      accuracyPct,
      progressPct: Math.round(((countProg + accProg) / 2) * 100),
      nextHint: `Next: Lab Analyst (15 checks & 55% accuracy)`,
    };
  }
  return {
    tier: 'Trainee',
    accuracyPct,
    progressPct: Math.round((attempts / 10) * 100),
    nextHint: `Next: Bench Tech (${10 - attempts} more check${10 - attempts === 1 ? '' : 's'})`,
  };
}
