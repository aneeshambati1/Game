import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkLicense,
  computeDHashFromGray9x8,
  extractYear,
  hammingDistance,
  isBlockedSource,
  isDuplicateHash,
  isSafeCaption,
} from '../../scripts/lib/media-utils';
import {
  buildApprovedExport,
  computeBalanceReport,
  type ReviewSourceItem,
} from './review';

function makeReviewItem(overrides: Partial<ReviewSourceItem>): ReviewSourceItem {
  return {
    id: 'a1',
    file: '/media/photo/a1.webp',
    isAI: false,
    subject: 'nature',
    difficulty: 2,
    clue: null,
    source: 'https://example.org/item',
    sourceName: 'commoncatalog-cc-by',
    license: 'CC BY',
    author: 'Tester',
    approved: false,
    capturedAt: '2010',
    device: 'Canon',
    bytes: 80000,
    width: 800,
    height: 800,
    meanLuma: 120,
    dHash: '0000000000000000',
    collectedAt: '2026-12-23T00:00:00.000Z',
    ...overrides,
  };
}

test('checkLicense accepts only CC0, PDM, CC BY, and Apache 2.0', () => {
  assert.equal(checkLicense('CC0'), 'CC0');
  assert.equal(checkLicense('CC0 1.0 Universal', 'https://creativecommons.org/publicdomain/zero/1.0/'), 'CC0');
  assert.equal(checkLicense('Public Domain Mark'), 'PDM');
  assert.equal(checkLicense('PD-US'), 'PDM');
  assert.equal(checkLicense('Attribution License', 'http://creativecommons.org/licenses/by/2.0/'), 'CC BY');
  assert.equal(checkLicense('CC BY 4.0'), 'CC BY');
  assert.equal(checkLicense('apache-2.0'), 'Apache 2.0');

  // Strict rejections
  assert.equal(checkLicense('CC BY-NC 4.0'), null);
  assert.equal(checkLicense('CC BY-ND 2.0'), null);
  assert.equal(checkLicense('CC BY-SA 4.0'), null);
  assert.equal(checkLicense('CC BY-NC-SA 4.0'), null);
  assert.equal(checkLicense('All Rights Reserved'), null);
  assert.equal(checkLicense('unknown'), null);
  assert.equal(checkLicense(''), null);
});

test('isBlockedSource blocks news agencies, stock sites, National Geographic, and social media', () => {
  assert.equal(isBlockedSource('https://www.gettyimages.com/detail/123'), true);
  assert.equal(isBlockedSource('https://www.shutterstock.com/image/456'), true);
  assert.equal(isBlockedSource('https://www.nationalgeographic.com/photo'), true);
  assert.equal(isBlockedSource('https://www.reuters.com/news'), true);
  assert.equal(isBlockedSource('https://instagram.com/p/xyz'), true);
  assert.equal(isBlockedSource('https://commons.wikimedia.org/wiki/File:Test.jpg'), false);
});

test('isSafeCaption accepts ordinary everyday scenes and rejects faces, war, and CGI tells', () => {
  assert.equal(isSafeCaption('A tabby cat sleeping beside a wooden window frame'), true);
  assert.equal(isSafeCaption('Freshly baked bread sitting on a kitchen table'), true);
  assert.equal(isSafeCaption('A portrait of a smiling woman on a street'), false);
  assert.equal(isSafeCaption('Soldier standing near a war tank'), false);
  assert.equal(isSafeCaption('3d render of a glowing coffee mug, octane'), false);
  assert.equal(isSafeCaption('Anne Frank diary page scanned'), false);
});

test('dHash, hammingDistance, and duplicate detection work identically', () => {
  const grad = new Uint8Array(72);
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 9; col++) {
      grad[row * 9 + col] = col * 20;
    }
  }
  const hashA = computeDHashFromGray9x8(grad);
  assert.equal(hashA.length, 16);
  assert.equal(hammingDistance(hashA, hashA), 0);
  assert.equal(hammingDistance('0000000000000000', '000000000000000f'), 4);
  assert.equal(isDuplicateHash(hashA, [hashA]), true);
  assert.equal(isDuplicateHash('0000000000000000', ['ffffffffffffffff']), false);
});

test('extractYear extracts valid years cleanly', () => {
  assert.equal(extractYear('2007-05-19T16:03:54'), 2007);
  assert.equal(extractYear('18 May 2019'), 2019);
  assert.equal(extractYear('no year'), null);
});

test('computeBalanceReport flags file-size and brightness giveaways', () => {
  const items = [
    makeReviewItem({ id: 'r1', isAI: false, bytes: 100 * 1024, meanLuma: 100 }),
    makeReviewItem({ id: 'a1', isAI: true, bytes: 50 * 1024, meanLuma: 140 }),
  ];
  const report = computeBalanceReport(items, {
    r1: { status: 'approved', difficulty: 1 },
    a1: { status: 'approved', difficulty: 3 },
  });
  assert.equal(report.real.approved, 1);
  assert.equal(report.ai.approved, 1);
  assert.equal(report.warnings.length, 2);

  const exported = buildApprovedExport(items, {
    r1: { status: 'approved', difficulty: 1 },
    a1: { status: 'dropped' },
  });
  assert.equal(exported.length, 1);
  assert.equal(exported[0].id, 'r1');
  assert.equal(exported[0].approved, true);
  assert.equal(exported[0].difficulty, 1);
});
