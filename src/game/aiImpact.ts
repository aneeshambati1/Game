export const AI_IMPACT_MIN_ANSWERS = 10;

export type AiImpactCategory = 'photo' | 'voice' | 'article' | 'website';

export interface AiImpactAnswer {
  category: AiImpactCategory;
  /** Ground truth for the item the player had to classify. */
  wasAI: boolean;
  /** Whether the player's answer was correct. */
  correct: boolean;
  /** Explicit confidence or the existing hold-to-confirm action. */
  isSure: boolean;
  /** An unanswered timeout is still a wrong answer. */
  timedOut: boolean;
}

export type AiImpactBand =
  | 'Sharp Eye'
  | 'Slightly Fooled'
  | "AI's Got You"
  | 'Fully Cooked';

export interface AiImpactCategoryStat {
  category: AiImpactCategory;
  attempts: number;
  wrong: number;
  timeouts: number;
  errorRate: number;
}

export interface AiImpactReport {
  answerCount: number;
  score: number;
  band: AiImpactBand;
  aiItems: number;
  realItems: number;
  aiCalledHuman: number;
  realCalledAI: number;
  sureWrong: number;
  playPattern: string;
  categoryStats: AiImpactCategoryStat[];
  mostFooled: AiImpactCategoryStat | null;
}

const CATEGORIES: readonly AiImpactCategory[] = ['photo', 'voice', 'article', 'website'];

export function shouldShowAiImpact(answerCount: number): boolean {
  return answerCount >= AI_IMPACT_MIN_ANSWERS;
}

export function getAiImpactBand(score: number): AiImpactBand {
  const safeScore = Math.max(0, Math.min(100, Math.round(score)));
  if (safeScore <= 25) return 'Sharp Eye';
  if (safeScore <= 50) return 'Slightly Fooled';
  if (safeScore <= 75) return "AI's Got You";
  return 'Fully Cooked';
}

/**
 * Computes the requested 60/25/15 score using only the answers in this run.
 * Timeouts are wrong answers and are attributed to the ground-truth side for
 * the two directional error shares; they can never count as confident errors.
 */
export function calculateAiImpact(answers: readonly AiImpactAnswer[]): AiImpactReport {
  let aiItems = 0;
  let realItems = 0;
  let aiCalledHuman = 0;
  let realCalledAI = 0;
  let sureWrong = 0;

  const categoryCounts = new Map<AiImpactCategory, { attempts: number; wrong: number; timeouts: number }>(
    CATEGORIES.map((category) => [category, { attempts: 0, wrong: 0, timeouts: 0 }]),
  );

  for (const answer of answers) {
    const wrong = answer.timedOut || !answer.correct;
    if (answer.wasAI) {
      aiItems++;
      if (wrong) aiCalledHuman++;
    } else {
      realItems++;
      if (wrong) realCalledAI++;
    }
    if (answer.isSure && wrong && !answer.timedOut) sureWrong++;

    const category = categoryCounts.get(answer.category);
    if (category) {
      category.attempts++;
      if (wrong) category.wrong++;
      if (answer.timedOut) category.timeouts++;
    }
  }

  const totalAnswers = answers.length;
  const aiMissShare = aiItems > 0 ? aiCalledHuman / aiItems : 0;
  const realFalseAlarmShare = realItems > 0 ? realCalledAI / realItems : 0;
  const confidentWrongShare = totalAnswers > 0 ? sureWrong / totalAnswers : 0;
  const score = Math.max(
    0,
    Math.min(100, Math.round(60 * aiMissShare + 25 * realFalseAlarmShare + 15 * confidentWrongShare)),
  );

  const categoryStats = CATEGORIES
    .map((category) => {
      const stats = categoryCounts.get(category)!;
      return {
        category,
        ...stats,
        errorRate: stats.attempts > 0 ? stats.wrong / stats.attempts : 0,
      };
    })
    .filter((stats) => stats.attempts > 0);

  const mostFooled = categoryStats
    .filter((stats) => stats.wrong > 0)
    .sort((a, b) => b.errorRate - a.errorRate || b.wrong - a.wrong || b.attempts - a.attempts)[0] ?? null;

  let playPattern = 'You spotted every example correctly.';
  if (aiCalledHuman > realCalledAI) {
    playPattern = 'You trusted AI-made items too easily.';
  } else if (realCalledAI > aiCalledHuman) {
    playPattern = 'You doubted real things more often.';
  } else if (aiCalledHuman > 0 || realCalledAI > 0) {
    playPattern = 'Both convincing AI and real examples fooled you.';
  }

  return {
    answerCount: totalAnswers,
    score,
    band: getAiImpactBand(score),
    aiItems,
    realItems,
    aiCalledHuman,
    realCalledAI,
    sureWrong,
    playPattern,
    categoryStats,
    mostFooled,
  };
}
