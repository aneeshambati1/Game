import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBlindSpotInsight,
  computePsychSignals,
  createEmptyProfile,
  getTargetDifficulty,
  isLongMode,
  pickNonRepeatingLine,
  recordRoundOutcome,
  selectNextMode,
} from './director';
import { formatRealPhotoFact } from './arenaTypes';
import type { ReviewSourceItem } from './review';

test('selectNextMode surfaces all modes early (1 photo, 2 voice, 3 web, 4 showdown, 5 wiki), avoids adjacent long rounds, never repeats', () => {
  let profile = createEmptyProfile();
  const seen: string[] = [];

  for (let r = 1; r <= 18; r++) {
    const next = selectNextMode(
      profile,
      {
        roundNumber: r,
        streak: r % 3,
        lives: 3,
        hasLiveWikiReady: true,
        hasLiveChatReady: true,
        hasCommunityReady: true,
      },
      () => ((r * 37) % 100) / 100,
    );
    seen.push(next);

    if (r === 1) assert.equal(next, 'photo', 'Round 1 must open with photo');
    if (r === 2) assert.equal(next, 'voice', 'Round 2 must introduce voice');
    if (r === 3) assert.equal(next, 'web', 'Round 3 must introduce website');
    if (r === 4) assert.equal(next, 'showdown', 'Round 4 must introduce 2-up showdown');
    if (r === 5) assert.equal(next, 'wiki', 'Round 5 must introduce Wiki');

    if (r >= 2) {
      const prev = seen[r - 2];
      assert.notEqual(next, prev, `Repeated mode ${next} at round ${r}`);
      assert.ok(
        !(isLongMode(prev as Parameters<typeof isLongMode>[0]) && isLongMode(next)),
        `Adjacent long rounds (${prev} -> ${next}) at round ${r}`,
      );
    }

    profile = recordRoundOutcome(profile, next, true, 3000, r);
  }
});

test('getTargetDifficulty adjusts difficulty smoothly from observed streaks and accuracy', () => {
  assert.equal(getTargetDifficulty(0, 2, 4, 2), 1); // struggling -> easier
  assert.equal(getTargetDifficulty(0, 0, 8, 2), 1); // low accuracy -> easier
  assert.equal(getTargetDifficulty(0, 0, 2, 1), 2); // baseline -> balanced
  assert.equal(getTargetDifficulty(3, 0, 4, 4), 3); // hot streak -> harder
  assert.equal(getTargetDifficulty(1, 0, 10, 9), 3); // high accuracy -> harder
});

test('computePsychSignals detects boredom, fatigue, and frustration accurately', () => {
  let profile = createEmptyProfile();
  profile = recordRoundOutcome(profile, 'wiki', false, 900, 1);
  profile = recordRoundOutcome(profile, 'web', false, 850, 2);

  const signals = computePsychSignals(profile, 1);
  assert.ok(signals.boredomRisk >= 0.5, 'Expected elevated boredom risk from rapid <1400ms taps');
  assert.ok(signals.fatigueRisk >= 0.8, 'Expected elevated fatigue risk after 2 reading rounds');
  assert.ok(signals.frustrationRisk >= 0.9, 'Expected elevated frustration risk at 2 misses + 1 life');
});

test('buildBlindSpotInsight identifies strongest, weakest, archetype, and confidence calibration', () => {
  const insight = buildBlindSpotInsight(
    {
      photo: { attempts: 4, correct: 4, totalMs: 9200 },
      voice: { attempts: 2, correct: 2, totalMs: 12000 },
      showdown: { attempts: 2, correct: 1, totalMs: 6000 },
      web: { attempts: 3, correct: 1, totalMs: 18000 },
      wiki: { attempts: 0, correct: 0, totalMs: 0 },
      chat: { attempts: 2, correct: 1, totalMs: 11000 },
      community: { attempts: 0, correct: 0, totalMs: 0 },
    },
    { attempts: 3, correct: 1 },
  );
  assert.equal(insight.strongestMode?.mode, 'photo');
  assert.equal(insight.strongestMode?.pct, 100);
  assert.equal(insight.weakestMode?.mode, 'web');
  assert.equal(insight.weakestMode?.pct, 33);
  assert.ok(insight.archetype.length > 0);
  assert.match(insight.calibrationNote ?? '', /1\/3/);
});

test('computePsychSignals detects hesitation after slow rounds', () => {
  let p = createEmptyProfile();
  p = recordRoundOutcome(p, 'photo', true, 10500, 1);
  p = recordRoundOutcome(p, 'web', false, 11200, 2);
  const sig = computePsychSignals(p, 2, 0);
  assert.ok(sig.hesitationRisk >= 0.75);
  assert.equal(sig.state, 'hesitating');
});

test('pickNonRepeatingLine does not repeat until pool exhausts', () => {
  const pool = ['A', 'B', 'C'];
  const used = new Set<number>();
  const picked = [
    pickNonRepeatingLine(pool, used, () => 0.1),
    pickNonRepeatingLine(pool, used, () => 0.5),
    pickNonRepeatingLine(pool, used, () => 0.9),
  ];
  assert.equal(new Set(picked).size, 3);
});

test('formatRealPhotoFact prints only real metadata and returns null for AI', () => {
  const real: ReviewSourceItem = {
    id: 'r1',
    file: '/media/photo/r1.webp',
    isAI: false,
    subject: 'nature',
    difficulty: 2,
    clue: null,
    source: 'https://example.org',
    sourceName: 'commoncatalog-cc-by',
    license: 'CC BY',
    author: 'Jennifurr-Jinx',
    approved: true,
    capturedAt: '2007',
    device: 'NIKON D70s',
    bytes: 100000,
    width: 800,
    height: 800,
    meanLuma: 120,
    dHash: '0000000000000000',
    collectedAt: '2026-12-23T00:00:00Z',
  };
  assert.equal(formatRealPhotoFact(real), 'Shot in 2007 on a NIKON D70s by Jennifurr-Jinx (CC BY)');
  assert.equal(formatRealPhotoFact({ ...real, isAI: true }), null);
});
