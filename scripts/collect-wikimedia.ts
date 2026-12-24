import {
  checkLicense,
  extractYear,
  inferSubjectTag,
  isBlockedSource,
  isSafeCaption,
  processBufferToSquareWebp,
  stripHtml,
  type CollectorState,
  type ManifestItem,
} from './lib/media-utils';
import type { CollectSourceResult } from './collect-commoncatalog';

const WIKIMEDIA_API = 'https://commons.wikimedia.org/w/api.php';
const USER_AGENT = 'BeatTheForgerCollector/0.1 (local open-license test)';

const SEARCH_QUERIES = [
  'coffee mug wooden desk',
  'sourdough bread table',
  'tabby cat window',
  'rainy street pavement',
  'farmers market vegetables',
  'ceramic cup espresso',
  'park bench autumn leaves',
  'bicycle brick wall',
  'kitchen counter fruit bowl',
  'forest trail moss mushrooms',
  'bookshelf wooden lamp',
  'harbor boats reflection',
];

interface WikimediaPage {
  pageid: number;
  title: string;
  imageinfo?: Array<{
    url?: string;
    thumburl?: string;
    width?: number;
    height?: number;
    mime?: string;
    descriptionurl?: string;
    extmetadata?: {
      LicenseShortName?: { value?: string };
      LicenseUrl?: { value?: string };
      Artist?: { value?: string };
      DateTimeOriginal?: { value?: string };
      ImageDescription?: { value?: string };
      ObjectName?: { value?: string };
    };
  }>;
}

function inc(map: Record<string, number>, key: string) {
  map[key] = (map[key] ?? 0) + 1;
}

/**
 * Collects CC0 / Public Domain / CC BY real photographs from Wikimedia Commons,
 * targeting open-license categories directly so we don't burn requests on CC BY-SA files,
 * and capping capture year <= 2021.
 */
export async function collectFromWikimedia(
  limit: number,
  state: CollectorState,
): Promise<CollectSourceResult> {
  const added: ManifestItem[] = [];
  const rejected: Record<string, number> = {};
  let scanned = 0;

  if (limit <= 0) return { added, scanned, rejected };

  const seenSet = new Set(state.seenSourceKeys);

  for (
    let attempt = 0;
    attempt < SEARCH_QUERIES.length && added.length < limit;
    attempt++
  ) {
    const queryIdx = (state.wikimedia.subjectIndex + attempt) % SEARCH_QUERIES.length;
    const query = SEARCH_QUERIES[queryIdx];
    const params = new URLSearchParams({
      action: 'query',
      format: 'json',
      generator: 'search',
      gsrnamespace: '6',
      gsrsearch: `${query} filetype:bitmap (incategory:"CC-zero" OR incategory:"CC-BY-4.0" OR incategory:"CC-BY-2.0")`,
      gsrlimit: '15',
      gsroffset: String(attempt === 0 ? state.wikimedia.offset : 0),
      prop: 'imageinfo',
      iiprop: 'url|size|mime|extmetadata',
      iiurlwidth: '1000',
    });

    let pages: WikimediaPage[] = [];
    try {
      const res = await fetch(`${WIKIMEDIA_API}?${params.toString()}`, {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) {
        return {
          added,
          scanned,
          rejected,
          error: `Wikimedia Commons API returned HTTP ${res.status}`,
        };
      }
      const json = (await res.json()) as {
        query?: { pages?: Record<string, WikimediaPage> };
      };
      pages = Object.values(json.query?.pages ?? {});
    } catch (err) {
      return {
        added,
        scanned,
        rejected,
        error: `Wikimedia fetch failed: ${err instanceof Error ? err.message : String(err)}`,
      };
    }

    for (const page of pages) {
      if (added.length >= limit) break;
      scanned++;

      const info = page.imageinfo?.[0];
      if (!info) {
        inc(rejected, 'no_info');
        continue;
      }

      if (info.mime !== 'image/jpeg' && info.mime !== 'image/png' && info.mime !== 'image/webp') {
        inc(rejected, 'mime');
        continue;
      }

      const sourceUrl = info.descriptionurl || '';
      const downloadUrl = info.thumburl || info.url || '';
      if (!sourceUrl || !downloadUrl || isBlockedSource(sourceUrl)) {
        inc(rejected, 'blocked_or_missing_url');
        continue;
      }

      const key = `wm:${page.pageid}`;
      if (seenSet.has(key)) {
        inc(rejected, 'seen_before');
        continue;
      }

      const meta = info.extmetadata ?? {};
      const license = checkLicense(meta.LicenseShortName?.value, meta.LicenseUrl?.value);
      if (!license) {
        inc(rejected, 'license');
        continue;
      }

      const year = extractYear(meta.DateTimeOriginal?.value);
      if (year !== null && year >= 2022) {
        inc(rejected, 'post_2021');
        continue;
      }

      const desc = [
        page.title.replace(/^File:/i, '').replace(/[_-]+/g, ' '),
        stripHtml(meta.ObjectName?.value),
        stripHtml(meta.ImageDescription?.value),
      ]
        .filter(Boolean)
        .join(' ');
      if (!isSafeCaption(desc)) {
        inc(rejected, 'caption_filter');
        continue;
      }

      let imgBuf: Buffer;
      try {
        const imgRes = await fetch(downloadUrl, {
          headers: { 'User-Agent': USER_AGENT },
          signal: AbortSignal.timeout(20000),
        });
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

      const author = stripHtml(meta.Artist?.value) || 'Wikimedia Commons contributor';

      added.push({
        id: processed.id,
        file: processed.file,
        isAI: false,
        subject: inferSubjectTag(desc),
        difficulty: 2,
        clue: null,
        source: sourceUrl,
        sourceName: 'wikimedia-commons',
        license,
        author,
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
      await new Promise((r) => setTimeout(r, 350));
    }

    state.wikimedia.subjectIndex = (queryIdx + 1) % SEARCH_QUERIES.length;
    state.wikimedia.offset = 0;

    // Polite pause between API queries
    if (added.length < limit) {
      await new Promise((r) => setTimeout(r, 1400));
    }
  }

  return { added, scanned, rejected };
}
