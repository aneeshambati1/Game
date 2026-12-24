import fs from 'node:fs';
import path from 'node:path';
import photoRoom from '../src/data/photo-room.json';
import { VOICE_CLIPS } from '../src/data/voiceClips';
import { isEligiblePhotoSource } from '../src/game/photoSourcePolicy';

const publicDir = path.resolve(process.cwd(), 'public');
const exists = (url: string) =>
  fs.existsSync(path.join(publicDir, url.startsWith('/') ? url.slice(1) : url));

const availablePhotos = photoRoom.filter((item) => item.file && exists(item.file) && isEligiblePhotoSource(item));
const approvedPhotos = availablePhotos.filter((item) => item.approved);
const realPhotos = approvedPhotos.filter((item) => !item.isAI);
const aiPhotos = approvedPhotos.filter((item) => item.isAI);

function chooseLumaMatched<T extends { meanLuma: number }>(large: readonly T[], small: readonly T[]): T[] {
  const target = small.length;
  const mean = small.reduce((sum, item) => sum + item.meanLuma, 0) / target;
  let bestGap = Number.POSITIVE_INFINITY;
  let best: T[] = [];
  const visit = (start: number, picked: T[], total: number) => {
    if (picked.length === target) {
      const gap = Math.abs(total / target - mean);
      if (gap < bestGap) { bestGap = gap; best = picked; }
      return;
    }
    const remaining = target - picked.length;
    for (let index = start; index <= large.length - remaining; index += 1) {
      visit(index + 1, [...picked, large[index]], total + large[index].meanLuma);
    }
  };
  if (large.length <= 20) visit(0, [], 0);
  else {
    const sorted = [...large].sort((a, b) => a.meanLuma - b.meanLuma);
    for (let start = 0; start <= sorted.length - target; start += 1) {
      const candidate = sorted.slice(start, start + target);
      const gap = Math.abs(candidate.reduce((sum, item) => sum + item.meanLuma, 0) / target - mean);
      if (gap < bestGap) { bestGap = gap; best = candidate; }
    }
  }
  return best;
}

if (Math.min(realPhotos.length, aiPhotos.length) < 5) {
  throw new Error('Runtime media integrity check failed: fewer than five source-qualified approved items on one side.');
}
const targetPhotoCount = Math.min(realPhotos.length, aiPhotos.length);
const selectedReal = realPhotos.length > targetPhotoCount ? chooseLumaMatched(realPhotos, aiPhotos) : realPhotos;
const selectedAi = aiPhotos.length > targetPhotoCount ? chooseLumaMatched(aiPhotos, realPhotos) : aiPhotos;

const index = {
  photoFiles: [...new Set([...selectedReal, ...selectedAi].map((item) => item.file!))].sort(),
  voiceFiles: [...new Set(
    VOICE_CLIPS.filter((clip) => exists(clip.file)).map((clip) => clip.file),
  )].sort(),
};

if (index.photoFiles.length < 20 || index.voiceFiles.length < 6) {
  throw new Error('Runtime media integrity check failed: too few local assets.');
}

const photoItems = photoRoom.filter((item) => index.photoFiles.includes(item.file ?? ''));
const activeVoices = VOICE_CLIPS.filter((clip) => index.voiceFiles.includes(clip.file));

if (
  photoItems.filter((item) => !item.isAI).length !== photoItems.filter((item) => item.isAI).length ||
  activeVoices.filter((item) => !item.isAI).length !== activeVoices.filter((item) => item.isAI).length
) {
  throw new Error('Runtime media integrity check failed: real/AI pools are not balanced.');
}

const destination = path.resolve(process.cwd(), 'src/data/runtime-media.json');
fs.writeFileSync(destination, JSON.stringify(index, null, 2));
console.log(
  'Runtime media ready: ' + index.photoFiles.length + ' source-qualified balanced photos, ' +
  index.voiceFiles.length + ' voice clips (balanced).',
);
