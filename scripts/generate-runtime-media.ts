import fs from 'node:fs';
import path from 'node:path';
import photoRoom from '../src/data/photo-room.json';
import { VOICE_CLIPS } from '../src/data/voiceClips';

const publicDir = path.resolve(process.cwd(), 'public');
const exists = (url: string) =>
  fs.existsSync(path.join(publicDir, url.startsWith('/') ? url.slice(1) : url));

const index = {
  photoFiles: [...new Set(
    photoRoom
      .filter((item) => item.approved && item.file && exists(item.file))
      .map((item) => item.file!),
  )].sort(),
  voiceFiles: [...new Set(
    VOICE_CLIPS
      .filter((clip) => exists(clip.file))
      .map((clip) => clip.file),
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
  'Runtime media ready: ' + index.photoFiles.length + ' photos, ' +
  index.voiceFiles.length + ' voice clips (balanced).',
);
