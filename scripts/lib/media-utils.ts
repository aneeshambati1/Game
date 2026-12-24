import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export type AllowedLicense = 'CC0' | 'PDM' | 'CC BY' | 'Apache 2.0';

export type PhotoSourceName =
  | 'monet-flux-klein'
  | 'monet-flux-schnell'
  | 'monet-z-image'
  | 'commoncatalog-cc-by'
  | 'wikimedia-commons'
  | 'openverse'
  | 'met-museum';

export interface ManifestItem {
  id: string;
  file: string;
  isAI: boolean;
  subject: string | null;
  difficulty: 1 | 2 | 3;
  clue: string | null;
  source: string;
  sourceName: PhotoSourceName;
  license: AllowedLicense;
  author: string;
  datasetRowId?: string | null;
  datasetUrl?: string;
  assetSha256?: string;
  sourceAssetSha256?: string;
  approved: boolean;
  capturedAt: string | null;
  device: string | null;
  /** Technical audit stats stored for style-balance check (never exposed in gameplay). */
  bytes: number;
  width: number;
  height: number;
  meanLuma: number;
  dHash: string;
  collectedAt: string;
}

export interface CollectorState {
  monet: {
    'flux-klein': { shardIndex: number; entryIndex: number };
    'flux-schnell': { shardIndex: number; entryIndex: number };
    'z-image': { shardIndex: number; entryIndex: number };
  };
  commoncatalog: {
    offset: number;
  };
  wikimedia: {
    subjectIndex: number;
    offset: number;
  };
  openverse: {
    subjectIndex: number;
    page: number;
  };
  metmuseum: {
    subjectIndex: number;
    offset: number;
  };
  seenSourceKeys: string[];
  dHashes: string[];
  updatedAt: string;
}

export const MEDIA_DIR = path.resolve(process.cwd(), 'public/media/photo');
export const MANIFEST_PATH = path.resolve(process.cwd(), 'src/data/photo-room.json');
export const STATE_PATH = path.resolve(process.cwd(), 'scripts/.state/collect-state.json');

export const TARGET_SIZE = 800;
export const MAX_WEBP_BYTES = 150 * 1024;
export const DUPLICATE_HAMMING_THRESHOLD = 6;

const BLOCKED_DOMAINS_OR_SOURCES = [
  'nationalgeographic',
  'natgeo',
  'reuters',
  'associatedpress',
  'apimages',
  'gettyimages',
  'afp.com',
  'shutterstock',
  'alamy',
  'istockphoto',
  'adobestock',
  'stock.adobe',
  'dreamstime',
  '123rf',
  'depositphotos',
  'instagram.com',
  'facebook.com',
  'twitter.com',
  'x.com',
  'tiktok.com',
  'pinterest.com',
  'reddit.com',
];

const BLOCKED_CAPTION_PATTERNS = [
  // People / faces / portraits
  /\b(portrait|selfie|headshot|close[- ]?up face|human face|smiling face|person|people|man|men|woman|women|girl|boy|child|children|baby|toddler|crowd|couple|family|bride|groom|model|actor|actress|singer|president|politician|celebrity|soldier|officer|player|athlete|teenager|lady|gentleman|guy|kid|kids)\b/i,
  // Violence, war, atrocities, disasters, news, Holocaust
  /\b(war|battle|army|military|weapon|gun|rifle|missile|bomb|explosion|blood|wound|dead|corpse|murder|crime|police|arrest|protest|riot|disaster|earthquake|flood|wildfire|hurricane|tornado|crash|wreck|holocaust|nazi|anne frank|genocide|atrocity|refugee|funeral|grave)\b/i,
  // Logos, watermarks, screenshots, text-heavy
  /\b(logo|watermark|brand|trademark|screenshot|meme|infographic|poster|flyer|advertisement|billboard|magazine cover|book cover|qr code|barcode|newspaper|text only)\b/i,
  // Glossy / obvious non-photo AI tells
  /\b(3d render|cgi|octane|unreal engine|blender|illustration|painting|oil paint|watercolor|drawing|sketch|anime|manga|cartoon|comic|digital art|concept art|fantasy|sci-fi|cyberpunk|neon glow|hyperrealistic|ultra detailed|masterpiece|trending on artstation|statue of|surreal)\b/i,
];

const SAFE_SUBJECT_KEYWORDS = [
  'food', 'meal', 'dish', 'fruit', 'vegetable', 'bread', 'coffee', 'tea', 'cake', 'soup', 'bowl', 'plate', 'kitchen', 'table', 'cup', 'mug', 'crab', 'pasta', 'pizza', 'salad', 'market', 'grocery',
  'cat', 'dog', 'bird', 'duck', 'horse', 'sheep', 'cow', 'rabbit', 'squirrel', 'frog', 'fish', 'insect', 'butterfly', 'bee', 'deer', 'fox', 'pet', 'animal',
  'street', 'road', 'alley', 'bridge', 'bench', 'lamp', 'sidewalk', 'window', 'door', 'building', 'house', 'fence', 'stairs', 'train', 'bus', 'bicycle', 'bike', 'car', 'boat', 'harbor', 'station', 'park', 'garden',
  'room', 'chair', 'sofa', 'desk', 'bed', 'shelf', 'book', 'lamp', 'clock', 'curtain', 'floor', 'hallway', 'cabinet', 'mirror', 'plant', 'vase', 'pot',
  'tree', 'forest', 'leaf', 'leaves', 'flower', 'grass', 'rock', 'river', 'lake', 'stream', 'beach', 'sand', 'mountain', 'hill', 'cloud', 'sky', 'snow', 'rain', 'mushroom', 'moss', 'bark', 'field', 'path', 'trail',
  'mug', 'bottle', 'jar', 'shoe', 'bag', 'hat', 'umbrella', 'key', 'lock', 'scissors', 'brush', 'box', 'basket', 'tool', 'hammer', 'watch', 'glasses', 'camera', 'guitar', 'violin', 'piano', 'wheel', 'tire', 'brick', 'wall', 'sign',
];

export function checkLicense(rawName: string | null | undefined, rawUrl?: string | null): AllowedLicense | null {
  const name = (rawName ?? '').trim().toLowerCase();
  const url = (rawUrl ?? '').trim().toLowerCase();
  const combined = `${name} ${url}`;

  if (!name && !url) return null;

  // Explicitly reject NC, ND, SA-only, proprietary, or unknown
  if (
    /\b(nc|nd|non[- ]?commercial|no[- ]?deriv|noncommercial|noderivatives|all rights reserved|unknown|fair use|editorial)\b/i.test(
      combined,
    ) ||
    url.includes('/by-nc') ||
    url.includes('/by-nd') ||
    url.includes('/by-sa') ||
    /\bcc[- ]by[- ]sa\b/i.test(name) ||
    /\bsharealike\b/i.test(name)
  ) {
    return null;
  }

  if (
    name.includes('cc0') ||
    name.includes('zero') ||
    url.includes('publicdomain/zero')
  ) {
    return 'CC0';
  }

  if (
    name.includes('public domain') ||
    name === 'pdm' ||
    name === 'pd' ||
    name.includes('pd-') ||
    name.includes('publicdomain') ||
    url.includes('publicdomain/mark')
  ) {
    return 'PDM';
  }

  if (
    name.includes('apache-2.0') ||
    name.includes('apache 2.0') ||
    name.includes('apache license 2') ||
    url.includes('apache.org/licenses/license-2.0')
  ) {
    return 'Apache 2.0';
  }

  if (
    name === 'attribution license' ||
    /\bcc[- ]by\b/i.test(name) ||
    /\bby\b\s*[0-4]\.[0-9]/i.test(name) ||
    url.includes('creativecommons.org/licenses/by/')
  ) {
    return 'CC BY';
  }

  return null;
}

export function isBlockedSource(urlOrSource: string | null | undefined): boolean {
  if (!urlOrSource) return false;
  const lower = urlOrSource.toLowerCase();
  return BLOCKED_DOMAINS_OR_SOURCES.some((token) => lower.includes(token));
}

export function isSafeCaption(text: string | null | undefined): boolean {
  if (!text) return false;
  const cleaned = text.trim();
  if (cleaned.length < 10) return false;
  if (BLOCKED_CAPTION_PATTERNS.some((re) => re.test(cleaned))) {
    return false;
  }
  const lower = cleaned.toLowerCase();
  return SAFE_SUBJECT_KEYWORDS.some((kw) => {
    const idx = lower.indexOf(kw);
    if (idx === -1) return false;
    const before = idx === 0 ? ' ' : lower[idx - 1];
    const after = idx + kw.length >= lower.length ? ' ' : lower[idx + kw.length];
    return !/[a-z]/.test(before) && !/[a-z]/.test(after);
  });
}

export function inferSubjectTag(text: string | null | undefined): string | null {
  if (!text) return null;
  const lower = text.toLowerCase();
  if (/\b(food|meal|dish|fruit|vegetable|bread|coffee|tea|cake|soup|bowl|plate|crab|pasta|pizza|salad|grocery)\b/.test(lower)) return 'food';
  if (/\b(cat|dog|bird|duck|horse|sheep|cow|rabbit|squirrel|frog|fish|insect|butterfly|bee|deer|fox|pet)\b/.test(lower)) return 'pets & animals';
  if (/\b(street|road|alley|bridge|bench|sidewalk|building|house|stairs|train|bus|bicycle|bike|car|boat|harbor|station)\b/.test(lower)) return 'streets';
  if (/\b(room|chair|sofa|desk|bed|shelf|kitchen|curtain|hallway|cabinet|mirror|vase|lamp)\b/.test(lower)) return 'rooms';
  if (/\b(tree|forest|leaf|leaves|flower|grass|rock|river|lake|stream|beach|sand|mountain|hill|cloud|sky|snow|rain|mushroom|moss|field|garden|park)\b/.test(lower)) return 'nature';
  return 'everyday objects';
}

export function extractYear(rawDate: string | null | undefined): number | null {
  if (!rawDate) return null;
  const match = String(rawDate).match(/\b(18|19|20)\d{2}\b/);
  return match ? Number.parseInt(match[0], 10) : null;
}

export function randomItemId(): string {
  return crypto.randomBytes(6).toString('hex');
}

export function hammingDistance(hexA: string, hexB: string): number {
  if (hexA.length !== hexB.length) return 64;
  let dist = 0;
  for (let i = 0; i < hexA.length; i++) {
    const x = parseInt(hexA[i], 16) ^ parseInt(hexB[i], 16);
    dist += (x & 1) + ((x >> 1) & 1) + ((x >> 2) & 1) + ((x >> 3) & 1);
  }
  return dist;
}

export function isDuplicateHash(
  candidateHash: string,
  existingHashes: readonly string[],
  threshold: number = DUPLICATE_HAMMING_THRESHOLD,
): boolean {
  for (const h of existingHashes) {
    if (hammingDistance(candidateHash, h) <= threshold) return true;
  }
  return false;
}

export function computeDHashFromGray9x8(grayPixels: Uint8Array | Buffer): string {
  if (grayPixels.length < 72) {
    throw new Error(`Expected 72 grayscale bytes for 9x8 dHash, got ${grayPixels.length}`);
  }
  let hex = '';
  for (let row = 0; row < 8; row++) {
    let byteVal = 0;
    for (let col = 0; col < 8; col++) {
      const left = grayPixels[row * 9 + col];
      const right = grayPixels[row * 9 + col + 1];
      byteVal = (byteVal << 1) | (left > right ? 1 : 0);
    }
    hex += byteVal.toString(16).padStart(2, '0');
  }
  return hex;
}

export function computeMeanLumaFromGray(grayPixels: Uint8Array | Buffer): number {
  if (grayPixels.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < grayPixels.length; i++) sum += grayPixels[i];
  return Math.round((sum / grayPixels.length) * 10) / 10;
}

export interface ProcessedImageResult {
  id: string;
  file: string;
  outputPath: string;
  bytes: number;
  width: number;
  height: number;
  meanLuma: number;
  dHash: string;
}

/**
 * Identical normalization pipeline for both real and AI images:
 * - Center square crop to exact 800x800
 * - Strip ALL metadata (-strip)
 * - Convert to WebP, stepping quality down to guarantee < 150 KB
 * - Compute 64-bit dHash and mean luminance from the final normalized file
 */
export function processBufferToSquareWebp(
  inputBuffer: Buffer,
  existingHashes: readonly string[],
  outDir: string = MEDIA_DIR,
): ProcessedImageResult | { skipped: 'too_small' | 'duplicate' | 'encode_failed'; dHash?: string } {
  fs.mkdirSync(outDir, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'btf-img-'));
  const tmpIn = path.join(tmpDir, 'input.bin');
  const tmpOut = path.join(tmpDir, 'out.webp');

  try {
    fs.writeFileSync(tmpIn, inputBuffer);

    // Check input dimensions so we don't upscale tiny thumbnails
    let origW = 0;
    let origH = 0;
    try {
      const dims = execFileSync('identify', ['-format', '%w %h', `${tmpIn}[0]`], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
      const [wStr, hStr] = dims.split(/\s+/);
      origW = Number.parseInt(wStr, 10) || 0;
      origH = Number.parseInt(hStr, 10) || 0;
    } catch {
      return { skipped: 'encode_failed' };
    }

    if (origW < 400 || origH < 400) {
      return { skipped: 'too_small' };
    }

    // Encode with identical center-crop, metadata strip, and WebP quality ladder
    const qualities = [82, 74, 66, 58, 50, 42];
    let finalBytes = 0;
    let encoded = false;

    for (const q of qualities) {
      execFileSync(
        'convert',
        [
          `${tmpIn}[0]`,
          '-auto-orient',
          '-strip',
          '-colorspace',
          'sRGB',
          '-resize',
          `${TARGET_SIZE}x${TARGET_SIZE}^`,
          '-gravity',
          'center',
          '-extent',
          `${TARGET_SIZE}x${TARGET_SIZE}`,
          '-quality',
          String(q),
          '-define',
          'webp:method=4',
          tmpOut,
        ],
        { stdio: ['ignore', 'ignore', 'ignore'] },
      );

      finalBytes = fs.statSync(tmpOut).size;
      encoded = true;
      if (finalBytes <= MAX_WEBP_BYTES) break;
    }

    if (!encoded || finalBytes === 0 || finalBytes > MAX_WEBP_BYTES) {
      return { skipped: 'encode_failed' };
    }

    // Compute dHash (9x8 grayscale) and mean luminance identically on final WebP
    const grayBuf = execFileSync(
      'convert',
      [tmpOut, '-colorspace', 'Gray', '-resize', '9x8!', '-depth', '8', 'gray:-'],
      { stdio: ['ignore', 'pipe', 'ignore'] },
    );

    const dHash = computeDHashFromGray9x8(grayBuf);
    if (isDuplicateHash(dHash, existingHashes)) {
      return { skipped: 'duplicate', dHash };
    }

    const meanLuma = computeMeanLumaFromGray(grayBuf);
    const id = randomItemId();
    const filename = `${id}.webp`;
    const outputPath = path.join(outDir, filename);
    fs.copyFileSync(tmpOut, outputPath);

    return {
      id,
      file: `/media/photo/${filename}`,
      outputPath,
      bytes: finalBytes,
      width: TARGET_SIZE,
      height: TARGET_SIZE,
      meanLuma,
      dHash,
    };
  } catch {
    return { skipped: 'encode_failed' };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export function createDefaultState(): CollectorState {
  return {
    monet: {
      'flux-klein': { shardIndex: 0, entryIndex: 0 },
      'flux-schnell': { shardIndex: 0, entryIndex: 0 },
      'z-image': { shardIndex: 0, entryIndex: 0 },
    },
    commoncatalog: { offset: 0 },
    wikimedia: { subjectIndex: 0, offset: 0 },
    openverse: { subjectIndex: 0, page: 1 },
    metmuseum: { subjectIndex: 0, offset: 0 },
    seenSourceKeys: [],
    dHashes: [],
    updatedAt: new Date().toISOString(),
  };
}

export function loadCollectorState(): CollectorState {
  try {
    if (!fs.existsSync(STATE_PATH)) return createDefaultState();
    const parsed = JSON.parse(fs.readFileSync(STATE_PATH, 'utf8')) as Partial<CollectorState>;
    const defaults = createDefaultState();
    return {
      monet: { ...defaults.monet, ...(parsed.monet ?? {}) },
      commoncatalog: { ...defaults.commoncatalog, ...(parsed.commoncatalog ?? {}) },
      wikimedia: { ...defaults.wikimedia, ...(parsed.wikimedia ?? {}) },
      openverse: { ...defaults.openverse, ...(parsed.openverse ?? {}) },
      metmuseum: { ...defaults.metmuseum, ...(parsed.metmuseum ?? {}) },
      seenSourceKeys: Array.isArray(parsed.seenSourceKeys) ? parsed.seenSourceKeys : [],
      dHashes: Array.isArray(parsed.dHashes) ? parsed.dHashes : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : defaults.updatedAt,
    };
  } catch {
    return createDefaultState();
  }
}

export function saveCollectorState(state: CollectorState): void {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  state.updatedAt = new Date().toISOString();
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2) + '\n', 'utf8');
}

export function loadManifest(): ManifestItem[] {
  try {
    if (!fs.existsSync(MANIFEST_PATH)) return [];
    const parsed = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    return Array.isArray(parsed) ? (parsed as ManifestItem[]) : [];
  } catch {
    return [];
  }
}

export function saveManifest(items: ManifestItem[]): void {
  fs.mkdirSync(path.dirname(MANIFEST_PATH), { recursive: true });
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(items, null, 2) + '\n', 'utf8');
}

export function stripHtml(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}
