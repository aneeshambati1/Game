import {
  loadCollectorState,
  loadManifest,
  saveCollectorState,
  saveManifest,
  type ManifestItem,
} from './lib/media-utils';
import { collectFromCommonCatalog } from './collect-commoncatalog';
import { collectFromMonet, type MonetFolder } from './collect-monet';
import { collectFromOpenverse } from './collect-openverse';
import { collectFromWikimedia } from './collect-wikimedia';
import { collectFromMetMuseum } from './collect-metmuseum';

function parseArg(name: string, fallback: string): string {
  const prefix = `--${name}=`;
  const found = process.argv.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

async function main() {
  const source = parseArg('source', 'all');
  const limitRaw = Number.parseInt(parseArg('limit', '10'), 10);
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : 10;

  const state = loadCollectorState();
  const manifest = loadManifest();
  const report: Array<{
    source: string;
    added: number;
    scanned: number;
    rejected: Record<string, number>;
    error?: string;
  }> = [];

  const append = (items: ManifestItem[]) => {
    manifest.push(...items);
  };

  if (source === 'all' || source === 'monet') {
    const folders: MonetFolder[] = ['flux-klein', 'flux-schnell', 'z-image'];
    if (source === 'monet') {
      // Split limit evenly across the realistic synthetic folders
      const perFolder = Math.max(1, Math.ceil(limit / folders.length));
      let remaining = limit;
      for (const folder of folders) {
        if (remaining <= 0) break;
        const target = Math.min(perFolder, remaining);
        const res = await collectFromMonet(folder, target, state);
        append(res.added);
        remaining -= res.added.length;
        report.push({ source: `monet:${folder}`, added: res.added.length, scanned: res.scanned, rejected: res.rejected, error: res.error });
        saveManifest(manifest);
        saveCollectorState(state);
      }
    } else {
      // For 'all', divide half of total budget across AI synthetic folders
      const aiBudget = Math.ceil(limit / 2);
      const perFolder = Math.max(1, Math.ceil(aiBudget / folders.length));
      let remaining = aiBudget;
      for (const folder of folders) {
        if (remaining <= 0) break;
        const target = Math.min(perFolder, remaining);
        const res = await collectFromMonet(folder, target, state);
        append(res.added);
        remaining -= res.added.length;
        report.push({ source: `monet:${folder}`, added: res.added.length, scanned: res.scanned, rejected: res.rejected, error: res.error });
        saveManifest(manifest);
        saveCollectorState(state);
      }
    }
  }

  if (source === 'all' || source === 'commoncatalog') {
    const target = source === 'commoncatalog' ? limit : Math.ceil(limit / 4);
    const res = await collectFromCommonCatalog(target, state);
    append(res.added);
    report.push({ source: 'commoncatalog', added: res.added.length, scanned: res.scanned, rejected: res.rejected, error: res.error });
    saveManifest(manifest);
    saveCollectorState(state);
  }

  if (source === 'all' || source === 'wikimedia') {
    const target = source === 'wikimedia' ? limit : Math.ceil(limit / 4);
    const res = await collectFromWikimedia(target, state);
    append(res.added);
    report.push({ source: 'wikimedia', added: res.added.length, scanned: res.scanned, rejected: res.rejected, error: res.error });
    saveManifest(manifest);
    saveCollectorState(state);
  }

  if (source === 'all' || source === 'openverse') {
    const target = source === 'openverse' ? limit : Math.max(1, Math.floor(limit / 8));
    const res = await collectFromOpenverse(target, state);
    append(res.added);
    report.push({ source: 'openverse', added: res.added.length, scanned: res.scanned, rejected: res.rejected, error: res.error });
    saveManifest(manifest);
    saveCollectorState(state);
  }

  if (source === 'all' || source === 'metmuseum') {
    const target = source === 'metmuseum' ? limit : Math.max(1, Math.floor(limit / 8));
    const res = await collectFromMetMuseum(target, state);
    append(res.added);
    report.push({ source: 'metmuseum', added: res.added.length, scanned: res.scanned, rejected: res.rejected, error: res.error });
    saveManifest(manifest);
    saveCollectorState(state);
  }

  console.log('\n=== PHOTO ROOM COLLECTION REPORT ===');
  for (const r of report) {
    console.log(
      `- ${r.source}: added=${r.added}, scanned=${r.scanned}, rejected=${JSON.stringify(r.rejected)}${
        r.error ? ` | ERROR: ${r.error}` : ''
      }`,
    );
  }
  const realCount = manifest.filter((m) => !m.isAI).length;
  const aiCount = manifest.filter((m) => m.isAI).length;
  console.log(`Total manifest items: ${manifest.length} (real=${realCount}, ai=${aiCount})`);
}

main().catch((err) => {
  console.error('Fatal collector error:', err);
  process.exit(1);
});
