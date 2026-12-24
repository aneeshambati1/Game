/**
 * All player-facing strings live in this single module.
 * Keep copy short, clear, and free of invented stats, URLs, or names.
 */
export const STRINGS = {
  appTitle: 'BEAT THE FORGER',
  placeholderLabel: 'PLACEHOLDER',
  placeholderSub: 'Stage 1 test card',

  openingNote: 'Did I make this one? You decide.',
  returningNote: (best: number) => `Back? Your record is ${best}.`,
  oneFromBest: '1 from your best',

  scoreLabel: 'SCORE',
  bestLabel: 'BEST',
  livesLabel: 'Lives remaining',
  roundLabel: (round: number) => `ITEM ${String(round).padStart(2, '0')}`,
  roundProgressLabel: (itemNum: number, total: number) =>
    `ITEM ${String(Math.min(itemNum, total)).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,

  btnAi: 'AI',
  btnReal: 'REAL',
  btnAiAria: 'Guess AI (swipe left)',
  btnRealAria: 'Guess Real (swipe right)',
  btnNext: 'TAP FOR NEXT',
  btnNextFinal: 'SEE RESULTS',
  btnAgain: 'Play another round',
  btnReplay: 'Play another round',

  swipeHintLeft: 'SWIPE LEFT',
  swipeHintRight: 'SWIPE RIGHT',

  scanningNote: 'Checking...',

  stampReal: 'REAL',
  stampForged: 'FORGED',

  outcomeRightReal: 'Right. That one was real.',
  outcomeRightAi: 'Right. That one was AI.',
  outcomeWrongReal: 'Wrong. You accused a real one.',
  outcomeWrongAi: 'Wrong. That one was AI.',

  badgeRight: 'RIGHT',
  badgeWrong: 'WRONG',

  brokenImageSkipped: "Item didn't load in 3s. Swapped cleanly — no penalty.",
  poolWrappedNote: (kindLabel: string) =>
    `All ${kindLabel} seen this session — reshuffling.`,

  stageNote: 'Stage 1 prototype · Placeholders only',

  roundCompleteTitle: 'ROUND COMPLETE',
  caseFileTitle: 'CASE CLOSED',
  caseFileFoolerLabel: 'WHAT FOOLED YOU',
  caseFileScoreLabel: 'SCORE',
  caseFileBestLabel: 'BEST',
  caseFileNewBest: 'NEW BEST',
  caseFileRoundsLabel: 'ITEMS',

  vaultEmptyTitle: 'VAULT EMPTY',
  vaultEmptyNote: "You've emptied the vault. New forgeries soon.",

  keyboardHint: 'Arrow keys: Left = AI, Right = Real',

  // Dev-only blind review screen (Stage 2)
  reviewLink: 'Blind review (dev)',
  reviewTitle: 'BLIND REVIEW',
  reviewBack: 'GAME',
  reviewBlindNote: 'Answer hidden. Judge difficulty or drop.',
  reviewCardLabel: (i: number, total: number) => `REVIEW ${String(i).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,
  reviewAnswerHidden: 'HIDDEN',
  reviewBtnDrop: 'DROP',
  reviewBtnEasy: 'EASY',
  reviewBtnMedium: 'MED',
  reviewBtnHard: 'HARD',
  reviewUndo: 'Undo',
  reviewReset: 'Reset',
  reviewExport: 'Export JSON',
  reviewExported: (count: number) => `Exported ${count} approved items.`,
  reviewShowBalance: 'Balance check',
  reviewHideBalance: 'Back to review',
  reviewBalanceHeading: 'BALANCE CHECK',
  reviewBalanceHint: 'Reveals aggregate Real vs AI stats to catch giveaways.',
  reviewBalanceWarnings: 'POSSIBLE GIVEAWAYS',
  reviewSourcesLabel: 'COLLECTED BY SOURCE',
  reviewDoneTitle: 'QUEUE DONE',
  reviewDoneNote: (approved: number, total: number) => `${approved} approved out of ${total} reviewed.`,
} as const;
