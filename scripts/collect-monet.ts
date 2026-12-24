import crypto from 'node:crypto';
import fs from 'node:fs';
import {
  checkLicense,
  inferSubjectTag,
  isSafeCaption,
  processBufferToSquareWebp,
  type CollectorState,
  type ManifestItem,
  type PhotoSourceName,
} from './lib/media-utils';

export type MonetFolder = 'flux-klein' | 'flux-schnell' | 'z-image';

const MONET_REPO_API = 'https://huggingface.co/api/datasets/jasperai/monet';
const MONET_RESOLVE_BASE = 'https://huggingface.co/datasets/jasperai/monet/resolve/main/';

interface MonetJsonSidecar {
  id?: string;
  license?: string;
  source?: string;
  'detection-face_mediapipe'?: string | unknown[];
  nsfw_bumble?: number;
  nsfw_falcon?: number;
  nsfw_jasperai?: number;
  wk_jasperai?: number;
  wk_laion?: number;
  caption_original?: string;
  caption_florence_2_large?: string;
  'caption_florence-2-large'?: string;
  width?: number;
  height?: number;
  least_dimension?: number;
}

export interface MonetCollectResult {
  added: ManifestItem[];
  scanned: number;
  rejected: Record<string, number>;
  error?: string;
}

function inc(map: Record<string, number>, key: string) {
  map[key] = (map[key] ?? 0) + 1;
}

/**
 * Streams a remote WebDataset .tar shard via fetch ReadableStream and aborts
 * immediately once `limit` accepted items are collected. Never downloads the full shard.
 */
export async function collectFromMonet(
  folder: MonetFolder,
  limit: number,
  state: CollectorState,
): Promise<MonetCollectResult> {
  const added: ManifestItem[] = [];
  const rejected: Record<string, number> = {};
  let scanned = 0;

  if (limit <= 0) return { added, scanned, rejected };

  // Verify dataset license first (strict license gate)
  let shardPaths: string[] = [];
  try {
    const metaRes = await fetch(MONET_REPO_API, { signal: AbortSignal.timeout(20000) });
    if (!metaRes.ok) {
      return { added, scanned, rejected, error: `MONET API returned HTTP ${metaRes.status}` };
    }
    const meta = (await metaRes.json()) as {
      tags?: string[];
      siblings?: Array<{ rfilename: string }>;
    };
    const licenseTags = (meta.tags ?? []).filter((t) => t.startsWith('license:'));
    const hasApache = licenseTags.some((t) => t.toLowerCase().includes('apache-2.0'));
    if (!hasApache) {
      return {
        added,
        scanned,
        rejected,
        error: `MONET license changed or not Apache 2.0: ${licenseTags.join(', ') || 'none'}`,
      };
    }

    const prefix = `v1.2.0/synthetic/${folder}/`;
    shardPaths = (meta.siblings ?? [])
      .map((s) => s.rfilename)
      .filter((f) => f.startsWith(prefix) && f.endsWith('.tar'))
      .sort();
  } catch (err) {
    return {
      added,
      scanned,
      rejected,
      error: `Failed to query MONET metadata: ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  if (shardPaths.length === 0) {
    return { added, scanned, rejected, error: `No synthetic .tar shards found for ${folder}` };
  }

  const cursor = state.monet[folder];
  const seenSet = new Set(state.seenSourceKeys);
  const sourceName = `monet-${folder}` as PhotoSourceName;
  const maxShardsThisCall = 2;
  let shardsTried = 0;

  for (
    let sIdx = cursor.shardIndex;
    sIdx < shardPaths.length && added.length < limit && shardsTried < maxShardsThisCall;
    sIdx++
  ) {
    shardsTried++;
    const shardPath = shardPaths[sIdx];
    const startEntryIndex = sIdx === cursor.shardIndex ? cursor.entryIndex : 0;
    const shardUrl = `${MONET_RESOLVE_BASE}${shardPath}`;
    const abortController = new AbortController();
    const deadlineMs = Date.now() + 25000;
    const abortTimer = setTimeout(() => abortController.abort(), 25000);
    console.log(`[monet:${folder}] streaming ${shardPath} (target ${limit}, startEntry=${startEntryIndex})`);

    let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
    try {
      const res = await fetch(shardUrl, { signal: abortController.signal });
      if (!res.ok || !res.body) {
        return {
          added,
          scanned,
          rejected,
          error: `MONET shard stream failed (${res.status}) for ${shardPath}`,
        };
      }
      reader = res.body.getReader();

      // O(1) chunk queue (avoids quadratic Buffer.concat on multi-MB streams)
      const chunks: Buffer[] = [];
      let totalBuffered = 0;
      let headOffset = 0;
      let entryCounter = 0;
      const pendingByKey = new Map<string, { jpg?: Buffer; json?: MonetJsonSidecar }>();

      const ensureBytes = async (needed: number): Promise<boolean> => {
        while (totalBuffered < needed) {
          if (Date.now() > deadlineMs) return false;
          const { done, value } = await reader!.read();
          if (done) return false;
          const buf = Buffer.from(value);
          if (buf.length > 0) {
            chunks.push(buf);
            totalBuffered += buf.length;
          }
        }
        return true;
      };

      const consumeBytes = async (count: number): Promise<Buffer | null> => {
        if (count === 0) return Buffer.alloc(0);
        const ok = await ensureBytes(count);
        if (!ok) return null;
        const head = chunks[0];
        if (head && head.length - headOffset >= count) {
          const out = head.subarray(headOffset, headOffset + count);
          headOffset += count;
          totalBuffered -= count;
          if (headOffset >= head.length) {
            chunks.shift();
            headOffset = 0;
          }
          return out;
        }
        const out = Buffer.allocUnsafe(count);
        let written = 0;
        while (written < count) {
          const cur = chunks[0];
          const avail = cur.length - headOffset;
          const take = Math.min(avail, count - written);
          cur.copy(out, written, headOffset, headOffset + take);
          written += take;
          headOffset += take;
          totalBuffered -= take;
          if (headOffset >= cur.length) {
            chunks.shift();
            headOffset = 0;
          }
        }
        return out;
      };

      // Skip bytes efficiently without allocating copies
      const skipBytes = async (count: number): Promise<boolean> => {
        let remaining = count;
        while (remaining > 0) {
          if (totalBuffered === 0) {
            if (Date.now() > deadlineMs) return false;
            const { done, value } = await reader!.read();
            if (done) return false;
            const buf = Buffer.from(value);
            if (buf.length > 0) {
              chunks.push(buf);
              totalBuffered += buf.length;
            }
            continue;
          }
          const cur = chunks[0];
          const avail = cur.length - headOffset;
          const drop = Math.min(avail, remaining);
          headOffset += drop;
          totalBuffered -= drop;
          remaining -= drop;
          if (headOffset >= cur.length) {
            chunks.shift();
            headOffset = 0;
          }
        }
        return true;
      };

      const maxEntriesToScan = Math.max(80, limit * 16);

      while (added.length < limit && scanned < maxEntriesToScan && Date.now() <= deadlineMs) {
        const hdr = await consumeBytes(512);
        if (!hdr || hdr.every((b) => b === 0)) break;

        const name = hdr.subarray(0, 100).toString('utf8').replace(/\0.*$/, '');
        const typeflag = String.fromCharCode(hdr[156]);
        const sizeOct = hdr.subarray(124, 136).toString('utf8').replace(/\0.*$/, '').trim();
        const size = Number.parseInt(sizeOct, 8) || 0;
        const paddedSize = Math.ceil(size / 512) * 512;

        if (typeflag === 'x' || typeflag === 'g' || !name) {
          if (!(await skipBytes(paddedSize))) break;
          continue;
        }

        const isJpg = name.endsWith('.jpg') || name.endsWith('.jpeg') || name.endsWith('.png');
        const isJson = name.endsWith('.json');
        if (!isJpg && !isJson) {
          if (!(await skipBytes(paddedSize))) break;
          continue;
        }

        const payload = await consumeBytes(paddedSize);
        if (!payload) break;

        const baseKey = name.replace(/\.(jpg|jpeg|png|json)$/i, '');
        const pair = pendingByKey.get(baseKey) ?? {};

        if (isJpg) {
          pair.jpg = Buffer.from(payload.subarray(0, size));
          pendingByKey.set(baseKey, pair);
        } else if (isJson) {
          try {
            pair.json = JSON.parse(payload.subarray(0, size).toString('utf8')) as MonetJsonSidecar;
            pendingByKey.set(baseKey, pair);
          } catch {
            inc(rejected, 'bad_json');
            pendingByKey.delete(baseKey);
          }
        }

        // Once we have both image and metadata sidecar, evaluate immediately
        if (pair.jpg && pair.json) {
          pendingByKey.delete(baseKey);
          entryCounter++;
          if (entryCounter <= startEntryIndex) {
            continue;
          }

          scanned++;
          cursor.shardIndex = sIdx;
          cursor.entryIndex = entryCounter;

          const expectedSource = 'synthetic-' + folder;
          if ((pair.json.source ?? '').trim().toLowerCase() !== expectedSource) {
            inc(rejected, 'source_partition');
            continue;
          }
          const itemKey = `monet:${folder}:${pair.json.id ?? baseKey}`;
          if (seenSet.has(itemKey)) {
            inc(rejected, 'seen_before');
            continue;
          }

          const license = checkLicense(pair.json.license ?? 'apache-2.0');
          if (!license) {
            inc(rejected, 'license');
            continue;
          }

          // Strict no-faces, low NSFW, low watermark filters
          // Note: MONET stores detection-face_mediapipe as a JSON-encoded string (e.g. "[]")
          const rawFaces = pair.json['detection-face_mediapipe'];
          let faces: unknown[] | null = null;
          if (Array.isArray(rawFaces)) {
            faces = rawFaces;
          } else if (typeof rawFaces === 'string') {
            try {
              const parsed = JSON.parse(rawFaces);
              if (Array.isArray(parsed)) faces = parsed;
            } catch {
              faces = null;
            }
          }
          if (!faces || faces.length > 0) {
            inc(rejected, 'face_detected');
            continue;
          }
          if (
            (pair.json.nsfw_bumble ?? 1) >= 0.25 ||
            (pair.json.nsfw_falcon ?? 1) >= 0.15 ||
            (pair.json.nsfw_jasperai ?? 1) >= 0.35
          ) {
            inc(rejected, 'nsfw');
            continue;
          }
          if (
            (pair.json.wk_jasperai ?? 1) >= 0.3 ||
            (pair.json.wk_laion ?? 1) >= 0.25
          ) {
            inc(rejected, 'watermark');
            continue;
          }

          const caption =
            pair.json.caption_original ||
            pair.json['caption_florence-2-large'] ||
            pair.json.caption_florence_2_large ||
            '';
          if (
            !isSafeCaption(caption) ||
            /^\s*(imagine|create|generate|depict|illustrate|design)\b/i.test(caption) ||
            /\b(digital painting|photorealistic|cinematic lighting|epic|majestic|underwater world)\b/i.test(caption)
          ) {
            inc(rejected, 'caption_filter');
            continue;
          }

          const processed = processBufferToSquareWebp(pair.jpg, state.dHashes);
          if ('skipped' in processed) {
            inc(rejected, processed.skipped);
            continue;
          }

          seenSet.add(itemKey);
          state.seenSourceKeys.push(itemKey);
          state.dHashes.push(processed.dHash);

          added.push({
            id: processed.id,
            file: processed.file,
            isAI: true,
            subject: inferSubjectTag(caption),
            difficulty: 2,
            clue: null,
            source: `https://huggingface.co/datasets/jasperai/monet/blob/main/${shardPath}`,
            sourceName,
            license,
            author: `jasperai/monet (${folder})`,
            datasetRowId: pair.json.id ?? baseKey,
            datasetUrl: 'https://huggingface.co/datasets/jasperai/monet',
            assetSha256: crypto.createHash('sha256').update(fs.readFileSync(processed.outputPath)).digest('hex'),
            sourceAssetSha256: crypto.createHash('sha256').update(pair.jpg).digest('hex'),
            approved: false,
            capturedAt: null,
            device: null,
            bytes: processed.bytes,
            width: processed.width,
            height: processed.height,
            meanLuma: processed.meanLuma,
            dHash: processed.dHash,
            collectedAt: new Date().toISOString(),
          });
          console.log(`[monet:${folder}] +1 (${added.length}/${limit}) ${processed.id} ${processed.bytes}B`);
        }
      }
    } catch (err) {
      if (added.length < limit) {
        console.log(`[monet:${folder}] stopped early: ${err instanceof Error ? err.message : String(err)}`);
      }
    } finally {
      clearTimeout(abortTimer);
      abortController.abort();
      reader = null;
    }

    if (added.length < limit) {
      cursor.shardIndex = sIdx + 1;
      cursor.entryIndex = 0;
    }
    console.log(`[monet:${folder}] shard done: added=${added.length}/${limit}, scanned=${scanned}, rejected=${JSON.stringify(rejected)}`);
  }

  return { added, scanned, rejected };
}
