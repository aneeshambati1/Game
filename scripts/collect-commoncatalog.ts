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

const ROWS_ENDPOINT =
  'https://datasets-server.huggingface.co/rows?dataset=common-canvas/commoncatalog-cc-by&config=default&split=train';

interface CommonCatalogRow {
  jpg?: { src?: string };
  blip2_caption?: string;
  caption?: string;
  licensename?: string;
  licenseurl?: string;
  width?: number;
  height?: number;
  unickname?: string;
  datetaken?: string;
  capturedevice?: string;
  pageurl?: string;
  title?: string;
}

export interface CollectSourceResult {
  added: ManifestItem[];
  scanned: number;
  rejected: Record<string, number>;
  error?: string;
}

function inc(map: Record<string, number>, key: string) {
  map[key] = (map[key] ?? 0) + 1;
}

/**
 * Fetches 100 rows per request from Hugging Face datasets-server /rows.
 * Keeps only rows with a named capture device and datetaken strictly before 2015.
 */
export async function collectFromCommonCatalog(
  limit: number,
  state: CollectorState,
): Promise<CollectSourceResult> {
  const added: ManifestItem[] = [];
  const rejected: Record<string, number> = {};
  let scanned = 0;

  if (limit <= 0) return { added, scanned, rejected };

  const seenSet = new Set(state.seenSourceKeys);
  let offset = state.commoncatalog.offset;
  const maxPages = Math.max(8, Math.ceil(limit * 1.2));

  for (let page = 0; page < maxPages && added.length < limit; page++) {
    const url = `${ROWS_ENDPOINT}&offset=${offset}&length=100`;
    let rows: Array<{ row: CommonCatalogRow; row_idx: number }> = [];

    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(25000) });
      if (!res.ok) {
        return {
          added,
          scanned,
          rejected,
          error: `CommonCatalog datasets-server returned HTTP ${res.status} at offset ${offset}`,
        };
      }
      const json = (await res.json()) as {
        rows?: Array<{ row: CommonCatalogRow; row_idx: number }>;
      };
      rows = json.rows ?? [];
      if (rows.length === 0) break;
    } catch (err) {
      return {
        added,
        scanned,
        rejected,
        error: `CommonCatalog fetch failed: ${err instanceof Error ? err.message : String(err)}`,
      };
    }

    for (let i = 0; i < rows.length && added.length < limit; i++) {
      const row = rows[i].row;
      scanned++;
      state.commoncatalog.offset = offset + i + 1;

      const sourceUrl = (row.pageurl || '').replace(/^http:\/\//i, 'https://');
      const imgUrl = row.jpg?.src || '';
      if (!imgUrl || !sourceUrl) {
        inc(rejected, 'missing_url');
        continue;
      }

      if (isBlockedSource(sourceUrl)) {
        inc(rejected, 'blocked_source');
        continue;
      }

      const key = `cc:${sourceUrl}`;
      if (seenSet.has(key)) {
        inc(rejected, 'seen_before');
        continue;
      }

      const license = checkLicense(row.licensename, row.licenseurl);
      if (!license) {
        inc(rejected, 'license');
        continue;
      }

      const device = (row.capturedevice ?? '').replace(/\+/g, ' ').trim();
      if (!device) {
        inc(rejected, 'no_device');
        continue;
      }

      const year = extractYear(row.datetaken);
      if (year === null || year >= 2015) {
        inc(rejected, 'date_out_of_range');
        continue;
      }

      const caption = [row.blip2_caption, row.caption, row.title].filter(Boolean).join(' ');
      if (!isSafeCaption(caption)) {
        inc(rejected, 'caption_filter');
        continue;
      }

      // Download image bytes and process identically to AI items
      let imgBuf: Buffer;
      try {
        const imgRes = await fetch(imgUrl, { signal: AbortSignal.timeout(20000) });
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

      const author = (row.unickname ?? '').replace(/\+/g, ' ').trim() || 'Unknown uploader';

      added.push({
        id: processed.id,
        file: processed.file,
        isAI: false,
        subject: inferSubjectTag(caption),
        difficulty: 2,
        clue: null,
        source: sourceUrl,
        sourceName: 'commoncatalog-cc-by',
        license,
        author,
        datasetRowId: String(rows[i].row_idx),
        datasetUrl: 'https://huggingface.co/datasets/common-canvas/commoncatalog-cc-by',
        assetSha256: crypto.createHash('sha256').update(fs.readFileSync(processed.outputPath)).digest('hex'),
        sourceAssetSha256: crypto.createHash('sha256').update(imgBuf).digest('hex'),
        approved: false,
        capturedAt: String(year),
        device,
        bytes: processed.bytes,
        width: processed.width,
        height: processed.height,
        meanLuma: processed.meanLuma,
        dHash: processed.dHash,
        collectedAt: new Date().toISOString(),
      });
    }

    offset += rows.length;
  }

  return { added, scanned, rejected };
}
