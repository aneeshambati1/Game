import crypto from 'node:crypto';
import fs from 'node:fs';
import {
  checkLicense,
  extractYear,
  inferSubjectTag,
  isBlockedSource,
  isSafeCaption,
  processBufferToSquareWebp,
  type CollectorState,
  type ManifestItem,
} from './lib/media-utils';
import type { CollectSourceResult } from './collect-commoncatalog';

const OPENVERSE_API = 'https://api.openverse.org/v1/images/';
const OPENVERSE_TOKEN_API = 'https://api.openverse.org/v1/auth_tokens/token/';

const SUBJECT_QUERIES = [
  'coffee mug table',
  'bread kitchen counter',
  'cat window',
  'dog park grass',
  'empty street alley',
  'leaves forest trail',
  'books wooden desk',
  'ceramic bowl fruit',
];

interface OpenverseImage {
  id: string;
  title?: string;
  url?: string;
  foreign_landing_url?: string;
  creator?: string;
  license?: string;
  license_version?: string;
  license_url?: string;
  indexed_on?: string;
  tags?: Array<{ name?: string }>;
}

async function getAccessToken(): Promise<string | null> {
  const clientId = process.env.OPENVERSE_CLIENT_ID;
  const clientSecret = process.env.OPENVERSE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: 'client_credentials',
  });
  const res = await fetch(OPENVERSE_TOKEN_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { access_token?: string };
  return data.access_token ?? null;
}

function inc(map: Record<string, number>, key: string) {
  map[key] = (map[key] ?? 0) + 1;
}

/**
 * Collects CC0 and Public Domain Mark photos from Openverse.
 * Supports optional OPENVERSE_CLIENT_ID / OPENVERSE_CLIENT_SECRET to avoid
 * anonymous IP rate limits (HTTP 429). Stops plainly on error.
 */
export async function collectFromOpenverse(
  limit: number,
  state: CollectorState,
): Promise<CollectSourceResult> {
  const added: ManifestItem[] = [];
  const rejected: Record<string, number> = {};
  let scanned = 0;

  if (limit <= 0) return { added, scanned, rejected };

  let headers: Record<string, string> = {};
  try {
    const token = await getAccessToken();
    if (token) headers = { Authorization: `Bearer ${token}` };
  } catch {
    // Fall back to anonymous request; HTTP 429 will be reported cleanly below
  }

  const seenSet = new Set(state.seenSourceKeys);

  for (let attempt = 0; attempt < SUBJECT_QUERIES.length && added.length < limit; attempt++) {
    const idx = (state.openverse.subjectIndex + attempt) % SUBJECT_QUERIES.length;
    const query = SUBJECT_QUERIES[idx];
    const page = attempt === 0 ? state.openverse.page : 1;

    const params = new URLSearchParams({
      q: query,
      license: 'cc0,pdm',
      page_size: '20',
      page: String(page),
      mature: 'false',
    });

    let results: OpenverseImage[] = [];
    try {
      const res = await fetch(`${OPENVERSE_API}?${params.toString()}`, {
        headers,
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        const bodyText = await res.text().catch(() => '');
        return {
          added,
          scanned,
          rejected,
          error: `Openverse returned HTTP ${res.status}: ${bodyText.slice(0, 220)}`,
        };
      }
      const data = (await res.json()) as { results?: OpenverseImage[] };
      results = data.results ?? [];
    } catch (err) {
      return {
        added,
        scanned,
        rejected,
        error: `Openverse request failed: ${err instanceof Error ? err.message : String(err)}`,
      };
    }

    for (const item of results) {
      if (added.length >= limit) break;
      scanned++;

      const sourceUrl = item.foreign_landing_url || '';
      const imgUrl = item.url || '';
      if (!sourceUrl || !imgUrl || isBlockedSource(sourceUrl)) {
        inc(rejected, 'blocked_or_missing_url');
        continue;
      }

      const key = `ov:${item.id}`;
      if (seenSet.has(key)) {
        inc(rejected, 'seen_before');
        continue;
      }

      const license = checkLicense(item.license, item.license_url);
      if (!license) {
        inc(rejected, 'license');
        continue;
      }

      const text = [item.title, ...(item.tags ?? []).map((t) => t.name)].filter(Boolean).join(' ');
      if (!isSafeCaption(text)) {
        inc(rejected, 'caption_filter');
        continue;
      }

      const year = extractYear(item.indexed_on);
      let imgBuf: Buffer;
      try {
        const imgRes = await fetch(imgUrl, { signal: AbortSignal.timeout(15000) });
        if (!imgRes.ok) {
          inc(rejected, 'download_failed');
          continue;
        }
        imgBuf = Buffer.from(await imgRes.arrayBuffer());
      } catch {
        inc(rejected, 'download_failed');
        continue;
      }

      const processed = processBufferToSquareWebp(imgBuf, state.dHashes);
      if ('skipped' in processed) {
        inc(rejected, processed.skipped);
        continue;
      }

      seenSet.add(key);
      state.seenSourceKeys.push(key);
      state.dHashes.push(processed.dHash);

      added.push({
        id: processed.id,
        file: processed.file,
        isAI: false,
        subject: inferSubjectTag(text),
        difficulty: 2,
        clue: null,
        source: sourceUrl,
        sourceName: 'openverse',
        license,
        author: item.creator?.trim() || 'Openverse contributor',
        datasetRowId: item.id,
        datasetUrl: 'https://openverse.org/',
        assetSha256: crypto.createHash('sha256').update(fs.readFileSync(processed.outputPath)).digest('hex'),
        sourceAssetSha256: crypto.createHash('sha256').update(imgBuf).digest('hex'),
        approved: false,
        capturedAt: year ? String(year) : null,
        device: null,
        bytes: processed.bytes,
        width: processed.width,
        height: processed.height,
        meanLuma: processed.meanLuma,
        dHash: processed.dHash,
        collectedAt: new Date().toISOString(),
      });
    }

    state.openverse.subjectIndex = (idx + 1) % SUBJECT_QUERIES.length;
    state.openverse.page = 1;
  }

  return { added, scanned, rejected };
}
