import test from 'node:test';
import assert from 'node:assert/strict';
import type { EvidenceItem } from '../data/items';
import {
  GAME_CONFIG,
  advanceRound,
  applyGuess,
  createInitialRun,
  evaluateGuess,
  finishScan,
  getCardTiltDeg,
  getPreloadFiles,
  isOneFromBest,
  isRoundComplete,
  resolveSwipeDirection,
  shuffleDeck,
  skipBrokenItem,
} from './rules';
import { pickUnseenFromPool } from './arenaTypes';

function makeItem(id: string, isAI: boolean, approved = true, file: string | null = null): EvidenceItem {
  return {
    id,
    file,
    isAI,
    subject: null,
    difficulty: 1,
    clue: null,
    source: null,
    license: null,
    author: null,
    approved,
    capturedAt: null,
    device: null,
  };
}

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('shuffleDeck keeps only approved items without duplicates', () => {
  const items = [
    makeItem('a1', true, true),
    makeItem('a2', false, true),
    makeItem('a3', true, false),
    makeItem('a4', false, true),
  ];
  const shuffled = shuffleDeck(items, makeSeededRng(42));
  assert.equal(shuffled.length, 3);
  assert.equal(new Set(shuffled.map((i) => i.id)).size, 3);
  assert.equal(shuffled.some((i) => i.id === 'a3'), false);
});

test('evaluateGuess handles real and AI answers accurately', () => {
  const aiItem = makeItem('x1', true);
  const realItem = makeItem('x2', false);

  const hitAi = evaluateGuess(aiItem, 'ai', 0, 3, 2);
  assert.equal(hitAi.correct, true);
  assert.equal(hitAi.nextScore, 1);
  assert.equal(hitAi.nextLives, 3);
  assert.equal(hitAi.isNewBest, false);

  const missAi = evaluateGuess(aiItem, 'real', 2, 1, 2);
  assert.equal(missAi.correct, false);
  assert.equal(missAi.nextScore, 2);
  assert.equal(missAi.nextLives, 0);
  assert.equal(missAi.isGameOver, true);

  const hitReal = evaluateGuess(realItem, 'real', 2, 2, 2);
  assert.equal(hitReal.correct, true);
  assert.equal(hitReal.nextScore, 3);
  assert.equal(hitReal.nextBest, 3);
  assert.equal(hitReal.isNewBest, true);
});

test('full run state transitions: ready -> scanning -> stamped -> gameover', () => {
  const items = [
    makeItem('1', true),
    makeItem('2', false),
    makeItem('3', true),
  ];
  let state = createInitialRun(items, 0, () => 0.99); // preserves order with Fisher-Yates at max
  assert.equal(state.phase, 'ready');
  assert.equal(state.lives, GAME_CONFIG.maxLives);

  // Wrong guess #1
  const first = state.deck[state.index];
  state = applyGuess(state, first.isAI ? 'real' : 'ai');
  assert.equal(state.phase, 'scanning');
  assert.equal(state.lives, 2);
  assert.equal(state.score, 0);

  // Ignore duplicate input while locked
  const locked = applyGuess(state, first.isAI ? 'ai' : 'real');
  assert.equal(locked, state);

  state = finishScan(state);
  assert.equal(state.phase, 'stamped');

  state = advanceRound(state);
  assert.equal(state.phase, 'ready');
  assert.equal(state.index, 1);

  // Right guess on #2
  const second = state.deck[state.index];
  state = applyGuess(state, second.isAI ? 'ai' : 'real');
  assert.equal(state.score, 1);
  assert.equal(state.best, 1);
  state = finishScan(state);
  state = advanceRound(state);
  assert.equal(state.phase, 'ready');
  assert.equal(state.index, 2);

  // Emptying deck ends with 'empty'
  const third = state.deck[state.index];
  state = applyGuess(state, third.isAI ? 'ai' : 'real');
  state = finishScan(state);
  state = advanceRound(state);
  assert.equal(state.phase, 'empty');
});

test('losing last life records the fooler item and enters gameover after stamp', () => {
  const items = [
    makeItem('a', false),
    makeItem('b', true),
    makeItem('c', false),
  ];
  let state = createInitialRun(items, 5, () => 0.99);

  for (let i = 0; i < 3; i++) {
    const current = state.deck[state.index];
    state = applyGuess(state, current.isAI ? 'real' : 'ai');
    state = finishScan(state);
    state = advanceRound(state);
  }

  assert.equal(state.phase, 'gameover');
  assert.equal(state.lives, 0);
  assert.equal(state.foolerItem?.id, 'c');
  assert.equal(state.foolerRound, 3);
  assert.equal(state.best, 5);
});

test('skipBrokenItem skips without losing a life or changing score', () => {
  const items = [makeItem('1', true), makeItem('2', false)];
  const initial = createInitialRun(items, 0, () => 0.99);
  const skipped = skipBrokenItem(initial);
  assert.equal(skipped.index, 1);
  assert.equal(skipped.lives, GAME_CONFIG.maxLives);
  assert.equal(skipped.score, 0);
  assert.equal(skipped.skippedCount, 1);
});

test('isOneFromBest only returns true when strictly one below a positive best', () => {
  assert.equal(isOneFromBest(0, 0), false);
  assert.equal(isOneFromBest(0, 1), true);
  assert.equal(isOneFromBest(4, 5), true);
  assert.equal(isOneFromBest(5, 5), false);
  assert.equal(isOneFromBest(6, 5), false);
  assert.equal(isOneFromBest(3, 5), false);
});

test('resolveSwipeDirection maps right=real, left=ai, short drag=null', () => {
  assert.equal(resolveSwipeDirection(90, 0), 'real');
  assert.equal(resolveSwipeDirection(-90, 0), 'ai');
  assert.equal(resolveSwipeDirection(30, 0.7), 'real');
  assert.equal(resolveSwipeDirection(-20, -0.7), 'ai');
  assert.equal(resolveSwipeDirection(40, 0.1), null);
  assert.equal(resolveSwipeDirection(-40, -0.1), null);
});

test('getCardTiltDeg stays within 1-2 degrees range and is non-zero', () => {
  for (let i = 0; i < 16; i++) {
    const tilt = Math.abs(getCardTiltDeg(i));
    assert.ok(tilt >= 0.8 && tilt <= 2.0, `Tilt ${tilt} out of expected subtle range`);
  }
});

test('getPreloadFiles returns next non-null image paths only', () => {
  const deck = [
    makeItem('1', false, true, '/img/1.webp'),
    makeItem('2', true, true, null),
    makeItem('3', false, true, '/img/3.webp'),
    makeItem('4', true, true, '/img/4.webp'),
    makeItem('5', false, true, '/img/5.webp'),
  ];
  assert.deepEqual(getPreloadFiles(deck, 0, 3), ['/img/3.webp', '/img/4.webp']);
});

test('isRoundComplete ends on 10 items or 0 lives', () => {
  assert.equal(GAME_CONFIG.roundLength, 10);
  assert.equal(isRoundComplete(0, 3), false);
  assert.equal(isRoundComplete(9, 1), false);
  assert.equal(isRoundComplete(10, 3), true);
  assert.equal(isRoundComplete(10, 1), true);
  assert.equal(isRoundComplete(3, 0), true);
});

test('pickUnseenFromPool avoids repeats until exhausted, then reports wrapped=true', () => {
  const pool = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const used = new Set<string>();

  const picks = [
    pickUnseenFromPool(pool, used, () => 0),
    pickUnseenFromPool(pool, used, () => 0),
    pickUnseenFromPool(pool, used, () => 0),
  ];
  assert.deepEqual(picks.map((p) => p.item.id), ['a', 'b', 'c']);
  assert.equal(picks.every((p) => p.wrapped === false), true);

  const wrappedPick = pickUnseenFromPool(pool, used, () => 0);
  assert.equal(wrappedPick.wrapped, true);
  assert.equal(wrappedPick.item.id, 'a');
});

import fs from 'node:fs';
import path from 'node:path';
import { pickAdaptiveUnseen } from './arenaTypes';
import { getRankInfo } from './storage';
import { WIKI_ARTICLES } from '../data/wikiArticles';
import { OFFLINE_WEB_SITES } from '../data/offlineWebSites';

test('pickAdaptiveUnseen prefers closest difficulty and wraps cleanly when exhausted', () => {
  const pool = [
    { id: 'e1', difficulty: 1 as const },
    { id: 'm1', difficulty: 2 as const },
    { id: 'h1', difficulty: 3 as const },
  ];
  const used = new Set<string>();
  const first = pickAdaptiveUnseen(pool, used, 3, () => 0);
  assert.equal(first.item.id, 'h1');
  assert.equal(first.wrapped, false);

  const second = pickAdaptiveUnseen(pool, used, 3, () => 0);
  assert.equal(second.item.id, 'm1');
  assert.equal(second.wrapped, false);

  const third = pickAdaptiveUnseen(pool, used, 3, () => 0);
  assert.equal(third.item.id, 'e1');
  assert.equal(third.wrapped, false);

  const wrapped = pickAdaptiveUnseen(pool, used, 1, () => 0);
  assert.equal(wrapped.wrapped, true);
  assert.equal(wrapped.item.id, 'e1');
});

test('getRankInfo derives honest local tiers strictly from observed attempts and accuracy', () => {
  assert.equal(getRankInfo(0, 0).tier, 'Trainee');
  assert.equal(getRankInfo(10, 4).tier, 'Bench Tech');
  assert.equal(getRankInfo(15, 9).tier, 'Lab Analyst');
  assert.equal(getRankInfo(30, 22).tier, 'Senior Examiner');
  assert.equal(getRankInfo(50, 42).tier, 'Chief Verifier');
  assert.equal(getRankInfo(50, 42).progressPct, 100);
});

import rawPhotoRoom from '../data/photo-room.json';
import runtimeMedia from '../data/runtime-media.json';
import { VOICE_CLIPS } from '../data/voiceClips';
import { computeBalanceReport, type ReviewSourceItem } from './review';

test('WIKI_ARTICLES is 50/50 balanced with unique IDs, key thumbnails, and pre-2022 CC BY-SA human revisions', () => {
  const real = WIKI_ARTICLES.filter((a) => !a.isAI);
  const ai = WIKI_ARTICLES.filter((a) => a.isAI);
  assert.equal(real.length, ai.length);
  assert.ok(real.length >= 6);
  assert.equal(new Set(WIKI_ARTICLES.map((a) => a.id)).size, WIKI_ARTICLES.length);
  for (const a of WIKI_ARTICLES) {
    assert.ok(a.paragraphs.length >= 2, `Missing script paragraphs on ${a.id}`);
    assert.ok(a.quickFacts.length >= 3, `Missing quickFacts infobox on ${a.id}`);
    const thumbPath = path.resolve(process.cwd(), 'public', a.imageFile.replace(/^\//, ''));
    assert.ok(fs.existsSync(thumbPath), `Missing Wiki thumbnail: ${thumbPath}`);
  }
  for (const a of real) {
    assert.ok(a.sourceUrl?.startsWith('https://en.wikipedia.org/'), `Missing Wikipedia URL on ${a.id}`);
    assert.equal(a.license, 'CC BY-SA 3.0');
    assert.ok(a.revisionDate && a.revisionDate < '2022-01-01', `Revision date must be pre-2022 on ${a.id}`);
  }
  for (const a of ai) {
    if (a.sourceUrl !== null) {
      assert.ok(
        a.sourceUrl.startsWith('https://en.wikipedia.org/wiki/Wikipedia:WikiProject_AI_Cleanup'),
        `Unexpected non-cleanup AI Wiki sourceUrl on ${a.id}`,
      );
    }
    assert.ok(a.tell && a.tell.length > 0);
  }
});

test('VOICE_CLIPS retains the full catalogue while the active runtime pool is balanced and contains only local MP3s', () => {
  const active = VOICE_CLIPS.filter((clip) => runtimeMedia.voiceFiles.includes(clip.file));
  const real = active.filter((clip) => !clip.isAI);
  const ai = active.filter((clip) => clip.isAI);
  assert.equal(new Set(VOICE_CLIPS.map((clip) => clip.id)).size, VOICE_CLIPS.length);
  assert.equal(real.length, ai.length);
  assert.ok(real.length >= 5);
  assert.ok(VOICE_CLIPS.length >= 20, 'The original voice catalogue should be preserved.');
  for (const clip of active) {
    const mp3Path = path.resolve(process.cwd(), 'public', clip.file.slice(1));
    assert.ok(fs.existsSync(mp3Path), 'Missing active voice file: ' + mp3Path);
    assert.ok(clip.durationSec >= 4 && clip.durationSec <= 25, 'Unexpected duration on ' + clip.id);
    assert.ok(clip.transcript.length > 20, 'Missing transcript on ' + clip.id);
  }
  assert.ok(VOICE_CLIPS.length > active.length, 'Missing-source entries should remain archived in the catalogue.');
});

test('photo-room.json preserves its full balanced catalogue while the active runtime pool contains only available assets', () => {
  const items = rawPhotoRoom as ReviewSourceItem[];
  const active = items.filter((item) => runtimeMedia.photoFiles.includes(item.file ?? ''));
  const real = active.filter((item) => !item.isAI);
  const ai = active.filter((item) => item.isAI);
  assert.equal(items.length, 64, 'The original 64-item source catalogue should be preserved.');
  assert.equal(items.filter((item) => !item.isAI).length, items.filter((item) => item.isAI).length);
  assert.equal(real.length, ai.length);
  assert.ok(real.length >= 10);
  assert.ok(active.length >= 20);
  for (const item of active) {
    assert.equal(item.approved, true, 'Unapproved photo in active deck: ' + item.id);
    const filePath = path.resolve(process.cwd(), 'public', (item.file ?? '').slice(1));
    assert.ok(fs.existsSync(filePath), 'Missing active photo file: ' + filePath);
  }
  assert.ok(active.length < items.length, 'Missing-source entries should remain in the catalogue, not the active deck.');
  const diffs = new Set(active.map((item) => item.difficulty));
  assert.ok(diffs.has(1) && diffs.has(2) && diffs.has(3), 'Active photo deck must cover difficulties 1, 2, and 3');
  const decisions = Object.fromEntries(
    items.map((item) => [item.id, { status: 'approved' as const, difficulty: item.difficulty }]),
  );
  const report = computeBalanceReport(items, decisions);
  assert.deepEqual(report.warnings, []);
});

test('live website challenges are balanced, HTTPS destinations with source and authorship evidence', () => {
  const real = OFFLINE_WEB_SITES.filter((s) => !s.isAI);
  const ai = OFFLINE_WEB_SITES.filter((s) => s.isAI);
  assert.equal(real.length, ai.length);
  assert.equal(OFFLINE_WEB_SITES.length, 16);
  assert.equal(ai.length, 8);
  assert.equal(real.length, 8);
  assert.equal(new Set(OFFLINE_WEB_SITES.map((s) => s.id)).size, OFFLINE_WEB_SITES.length);
  for (const site of OFFLINE_WEB_SITES) {
    assert.ok(site.liveUrl.startsWith('https://'), `Missing live HTTPS URL on ${site.id}`);
    assert.ok(site.sourceUrl.startsWith('https://'), `Missing provenance URL on ${site.id}`);
    assert.ok(site.title.trim().length > 2, `Missing post-answer title on ${site.id}`);
    assert.ok(site.credit.trim().length > 2, `Missing creator credit on ${site.id}`);
    assert.ok(site.tell.trim().length > 20, `Missing post-answer explanation on ${site.id}`);
    assert.ok(site.category.trim().length > 2, `Missing visual category on ${site.id}`);
    assert.ok(site.license.trim().length > 2, `Missing rights metadata on ${site.id}`);
    assert.ok([1, 2, 3].includes(site.difficulty), `Invalid difficulty on ${site.id}`);
  }
  assert.equal(OFFLINE_WEB_SITES.filter((s) => !s.liveUrl).length, 0, 'No offline-only mock sites may enter the live website round.');
});
