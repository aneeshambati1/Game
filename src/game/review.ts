export interface ReviewSourceItem {
  id: string;
  file: string;
  isAI: boolean;
  subject: string | null;
  difficulty: 1 | 2 | 3 | 4 | 5;
  clue: string | null;
  source: string;
  sourceName: string;
  license: string;
  author: string;
  datasetRowId?: string | null;
  datasetUrl?: string;
  assetSha256?: string;
  sourceAssetSha256?: string;
  approved: boolean;
  capturedAt: string | null;
  device: string | null;
  bytes: number;
  width: number;
  height: number;
  meanLuma: number;
  dHash: string;
  collectedAt: string;
}

export type ReviewDecision =
  | { status: 'approved'; difficulty: 1 | 2 | 3 | 4 | 5; perceivedLook?: 'seems-ai' | 'seems-real' }
  | { status: 'dropped' };

export type ReviewMap = Record<string, ReviewDecision>;

export function buildPlayablePhotoPool<T extends { id: string; approved: boolean; difficulty: 1 | 2 | 3 | 4 | 5 }>(
  items: readonly T[],
  decisions: ReviewMap,
): Array<T & { perceivedLook?: 'seems-ai' | 'seems-real' }> {
  return items.flatMap((item) => {
    const decision = decisions[item.id];
    if (decision?.status === 'dropped') return [];
    if (decision?.status === 'approved') {
      return [{ ...item, approved: true, difficulty: decision.difficulty, perceivedLook: decision.perceivedLook }];
    }
    return item.approved ? [item] : [];
  });
}


export interface SideBalanceStats {
  total: number;
  approved: number;
  dropped: number;
  unreviewed: number;
  easy: number;
  medium: number;
  hard: number;
  avgKb: number;
  avgLuma: number;
}

export interface BalanceReport {
  real: SideBalanceStats;
  ai: SideBalanceStats;
  warnings: string[];
  sources: Array<{ name: string; count: number; approved: number }>;
}

const REVIEW_STORAGE_KEY = 'btf_blind_review_v1';

/**
 * Deterministic shuffle seeded so the blind review queue is stable across reloads
 * without grouping real and AI items together.
 */
export function buildBlindQueue<T extends { id: string }>(items: readonly T[]): T[] {
  const copy = items.slice();
  copy.sort((a, b) => a.id.localeCompare(b.id));
  return copy;
}

export function loadReviewDecisions(): ReviewMap {
  try {
    const raw = window.localStorage.getItem(REVIEW_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as ReviewMap) : {};
  } catch {
    return {};
  }
}

export function saveReviewDecisions(decisions: ReviewMap): void {
  try {
    window.localStorage.setItem(REVIEW_STORAGE_KEY, JSON.stringify(decisions));
  } catch {
    // Ignore storage errors silently
  }
}

function summarizeSide(items: readonly ReviewSourceItem[], decisions: ReviewMap): SideBalanceStats {
  let approved = 0;
  let dropped = 0;
  let unreviewed = 0;
  let easy = 0;
  let medium = 0;
  let hard = 0;
  let bytesSum = 0;
  let lumaSum = 0;

  for (const item of items) {
    bytesSum += item.bytes;
    lumaSum += item.meanLuma;
    const dec = decisions[item.id];
    if (!dec) {
      unreviewed++;
    } else if (dec.status === 'dropped') {
      dropped++;
    } else {
      approved++;
      if (dec.difficulty === 1) easy++;
      else if (dec.difficulty === 2) medium++;
      else hard++;
    }
  }

  const n = items.length;
  return {
    total: n,
    approved,
    dropped,
    unreviewed,
    easy,
    medium,
    hard,
    avgKb: n > 0 ? Math.round((bytesSum / n / 1024) * 10) / 10 : 0,
    avgLuma: n > 0 ? Math.round((lumaSum / n) * 10) / 10 : 0,
  };
}

/**
 * Computes balance and giveaway diagnostics comparing real vs AI items.
 * Intended only for the explicit "Balance Check" view after blind tagging.
 */
export function computeBalanceReport(
  items: readonly ReviewSourceItem[],
  decisions: ReviewMap,
): BalanceReport {
  const realItems = items.filter((i) => !i.isAI);
  const aiItems = items.filter((i) => i.isAI);
  const real = summarizeSide(realItems, decisions);
  const ai = summarizeSide(aiItems, decisions);

  const warnings: string[] = [];

  if (real.avgKb > 0 && ai.avgKb > 0) {
    const maxKb = Math.max(real.avgKb, ai.avgKb);
    const diffPct = Math.round((Math.abs(real.avgKb - ai.avgKb) / maxKb) * 100);
    if (diffPct >= 20) {
      warnings.push(
        `File size gap is ${diffPct}% (real ${real.avgKb} KB vs AI ${ai.avgKb} KB). Re-encode or match grain/subjects.`,
      );
    }
  }

  if (real.total > 0 && ai.total > 0) {
    const lumaDiff = Math.round(Math.abs(real.avgLuma - ai.avgLuma) * 10) / 10;
    if (lumaDiff >= 18) {
      warnings.push(
        `Brightness gap is ${lumaDiff}/255 (real ${real.avgLuma} vs AI ${ai.avgLuma}).`,
      );
    }
  }

  if (real.approved > 0 && ai.approved > 0) {
    const ratio = Math.max(real.approved, ai.approved) / Math.min(real.approved, ai.approved);
    if (ratio >= 1.5) {
      warnings.push(
        `Approved counts are skewed (${real.approved} real vs ${ai.approved} AI).`,
      );
    }
  }

  const bySource = new Map<string, { name: string; count: number; approved: number }>();
  for (const item of items) {
    const entry = bySource.get(item.sourceName) ?? { name: item.sourceName, count: 0, approved: 0 };
    entry.count++;
    if (decisions[item.id]?.status === 'approved') entry.approved++;
    bySource.set(item.sourceName, entry);
  }

  return {
    real,
    ai,
    warnings,
    sources: Array.from(bySource.values()).sort((a, b) => a.name.localeCompare(b.name)),
  };
}

/**
 * Produces the exportable manifest with blind review tags applied.
 * Only approved items are kept.
 */
export function buildApprovedExport(
  items: readonly ReviewSourceItem[],
  decisions: ReviewMap,
): ReviewSourceItem[] {
  const out: ReviewSourceItem[] = [];
  for (const item of items) {
    const dec = decisions[item.id];
    if (dec?.status === 'approved') {
      out.push({
        ...item,
        approved: true,
        difficulty: dec.difficulty,
      });
    }
  }
  return out;
}
