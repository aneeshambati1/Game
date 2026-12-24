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
  const realItem¶»§q«^