export type LicenseType = 'CC0' | 'PDM' | 'CC BY' | 'Apache 2.0';

export interface EvidenceItem {
  /** Opaque neutral identifier — never encodes real vs AI. */
  id: string;
  /** Local packaged asset path (null while using Stage 1 placeholders). */
  file: string | null;
  /** Ground truth answer. */
  isAI: boolean;
  /** Optional subject category once real items are collected in Stage 2. */
  subject: string | null;
  /** Difficulty rating from blind review (1 = easy, 2 = medium, 3 = hard). */
  difficulty: 1 | 2 | 3;
  /** Optional human-written clue. */
  clue: string | null;
  /** Original source page URL (null for placeholders). */
  source: string | null;
  /** Verified reuse license (null for placeholders). */
  license: LicenseType | null;
  /** Creator/uploader credit (null for placeholders). */
  author: string | null;
  /** True only after blind review approval. */
  approved: boolean;
  /** Optional verified capture year/date from source data. */
  capturedAt: string | null;
  /** Optional verified camera/capture device from source data. */
  device: string | null;
}

/**
 * Stage 1 placeholder deck: 20 plain boxes (10 real, 10 AI).
 * No external URLs, invented credits, or fake metadata.
 * IDs are opaque and indistinguishable so nothing reveals the answer.
 */
export const PLACEHOLDER_ITEMS: readonly EvidenceItem[] = [
  { id: 'c8f1a2', file: null, isAI: true, subject: null, difficulty: 1, clue: null, source: null, license: null, author: null, approved: true, capturedAt: null, device: null },
  { id: 'd4b7e9', file: null, isAI: false, subject: null, difficulty: 1, clue: null, source: null, license: null, author: null, approved: true, capturedAt: null, device: null },
  { id: 'a9c3m1', file: null, isAI: true, subject: null, difficulty: 1, clue: null, source: null, license: null, author: null, approved: true, capturedAt: null, device: null },
  { id: 'p2k6w4', file: null, isAI: false, subject: null, difficulty: 1, clue: null, source: null, license: null, author: null, approved: true, capturedAt: null, device: null },
  { id: 'r5t8n3', file: null, isAI: false, subject: null, difficulty: 2, clue: null, source: null, license: null, author: null, approved: true, capturedAt: null, device: null },
  { id: 'h1q4v7', file: null, isAI: true, subject: null, difficulty: 2, clue: null, source: null, license: null, author: null, approved: true, capturedAt: null, device: null },
  { id: 'm6x2z8', file: null, isAI: true, subject: null, difficulty: 2, clue: null, source: null, license: null, author: null, approved: true, capturedAt: null, device: null },
  { id: 'j3y9f5', file: null, isAI: false, subject: null, difficulty: 2, clue: null, source: null, license: null, author: null, approved: true, capturedAt: null, device: null },
  { id: 'w7g1d6', file: null, isAI: false, subject: null, difficulty: 2, clue: null, source: null, license: null, author: null, approved: true, capturedAt: null, device: null },
  { id: 'b2n5s9', file: null, isAI: true, subject: null, difficulty: 2, clue: null, source: null, license: null, author: null, approved: true, capturedAt: null, device: null },
  { id: 'u4l8p1', file: null, isAI: true, subject: null, difficulty: 3, clue: null, source: null, license: null, author: null, approved: true, capturedAt: null, device: null },
  { id: 'e9r3k7', file: null, isAI: false, subject: null, difficulty: 3, clue: null, source: null, license: null, author: null, approved: true, capturedAt: null, device: null },
  { id: 'f6v2c4', file: null, isAI: false, subject: null, difficulty: 1, clue: null, source: null, license: null, author: null, approved: true, capturedAt: null, device: null },
  { id: 'n1j7h5', file: null, isAI: true, subject: null, difficulty: 1, clue: null, source: null, license: null, author: null, approved: true, capturedAt: null, device: null },
  { id: 't8z4q2', file: null, isAI: false, subject: null, difficulty: 2, clue: null, source: null, license: null, author: null, approved: true, capturedAt: null, device: null },
  { id: 'x3w6b9', file: null, isAI: true, subject: null, difficulty: 2, clue: null, source: null, license: null, author: null, approved: true, capturedAt: null, device: null },
  { id: 'q5d1y8', file: null, isAI: true, subject: null, difficulty: 3, clue: null, source: null, license: null, author: null, approved: true, capturedAt: null, device: null },
  { id: 'g7s9m3', file: null, isAI: false, subject: null, difficulty: 3, clue: null, source: null, license: null, author: null, approved: true, capturedAt: null, device: null },
  { id: 'v2a4u6', file: null, isAI: false, subject: null, difficulty: 2, clue: null, source: null, license: null, author: null, approved: true, capturedAt: null, device: null },
  { id: 'l9e5t1', file: null, isAI: true, subject: null, difficulty: 3, clue: null, source: null, license: null, author: null, approved: true, capturedAt: null, device: null },
];
