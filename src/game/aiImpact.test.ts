import { describe, expect, test } from 'bun:test';
import {
  calculateAiImpact,
  getAiImpactBand,
  shouldShowAiImpact,
  type AiImpactAnswer,
  type AiImpactCategory,
} from './aiImpact';

function answer(
  category: AiImpactCategory,
  wasAI: boolean,
  correct: boolean,
  isSure = false,
  timedOut = false,
): AiImpactAnswer {
  return { category, wasAI, correct, isSure, timedOut };
}

describe('AI impact score', () => {
  test('all-right round scores zero', () => {
    const answers = [
      ...Array.from({ length: 5 }, () => answer('photo', true, true)),
      ...Array.from({ length: 5 }, () => answer('voice', false, true)),
    ];
    expect(calculateAiImpact(answers).score).toBe(0);
    expect(calculateAiImpact(answers).band).toBe('Sharp Eye');
  });

  test('all-wrong round without confident guesses scores 85', () => {
    const answers = [
      ...Array.from({ length: 5 }, () => answer('photo', true, false)),
      ...Array.from({ length: 5 }, () => answer('website', false, false)),
    ];
    expect(calculateAiImpact(answers).score).toBe(85);
    expect(calculateAiImpact(answers).band).toBe('Fully Cooked');
  });

  test('all-wrong confident round scores 100', () => {
    const answers = [
      ...Array.from({ length: 5 }, () => answer('article', true, false, true)),
      ...Array.from({ length: 5 }, () => answer('website', false, false, true)),
    ];
    const report = calculateAiImpact(answers);
    expect(report.score).toBe(100);
    expect(report.sureWrong).toBe(10);
  });

  test('mixed round applies the 60/25/15 weights exactly', () => {
    const answers = [
      answer('photo', true, false, true),
      answer('photo', true, false),
      answer('voice', true, true),
      answer('article', true, true),
      answer('website', true, true),
      answer('voice', false, false, true),
      answer('voice', false, true),
      answer('article', false, true),
      answer('website', false, true),
      answer('photo', false, true),
    ];
    const report = calculateAiImpact(answers);
    // (2/5 * 60) + (1/5 * 25) + (2/10 * 15) = 32.
    expect(report.score).toBe(32);
    expect(report.band).toBe('Slightly Fooled');
    expect(report.playPattern).toBe('You trusted AI-made items too easily.');
    expect(report.mostFooled?.category).toBe('photo');
  });

  test('timeouts count as wrong, affect the directional score, and never count as sure-wrong', () => {
    const answers = [
      answer('photo', true, false, false, true),
      answer('website', false, false, false, true),
      ...Array.from({ length: 4 }, () => answer('voice', true, true)),
      ...Array.from({ length: 4 }, () => answer('article', false, true)),
    ];
    const report = calculateAiImpact(answers);
    expect(report.score).toBe(17);
    expect(report.sureWrong).toBe(0);
    expect(report.mostFooled?.category).toBe('photo');
    expect(report.categoryStats.find((item) => item.category === 'photo')?.timeouts).toBe(1);
  });

  test('does not show before ten answers', () => {
    expect(shouldShowAiImpact(9)).toBe(false);
    expect(shouldShowAiImpact(10)).toBe(true);
  });

  test('band boundaries match the requested ranges', () => {
    expect(getAiImpactBand(25)).toBe('Sharp Eye');
    expect(getAiImpactBand(26)).toBe('Slightly Fooled');
    expect(getAiImpactBand(50)).toBe('Slightly Fooled');
    expect(getAiImpactBand(51)).toBe("AI's Got You");
    expect(getAiImpactBand(75)).toBe("AI's Got You");
    expect(getAiImpactBand(76)).toBe('Fully Cooked');
  });
});
