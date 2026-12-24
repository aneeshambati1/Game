import { useMemo, useState } from 'react';
import { ArrowLeft, Download, RotateCcw, Undo2 } from 'lucide-react';
import rawPhotoRoom from '../data/photo-room.json';
import { STRINGS } from '../data/strings';
import {
  buildApprovedExport,
  buildBlindQueue,
  computeBalanceReport,
  loadReviewDecisions,
  saveReviewDecisions,
  type ReviewDecision,
  type ReviewMap,
  type ReviewSourceItem,
} from '../game/review';

interface BlindReviewViewProps {
  onExit: () => void;
}

const ITEMS = rawPhotoRoom as ReviewSourceItem[];

export function BlindReviewView({ onExit }: BlindReviewViewProps) {
  const queue = useMemo(() => buildBlindQueue(ITEMS), []);
  const [decisions, setDecisions] = useState<ReviewMap>(() => loadReviewDecisions());
  const [history, setHistory] = useState<string[]>([]);
  const [showBalance, setShowBalance] = useState(false);
  const [exportNote, setExportNote] = useState<string | null>(null);

  const reviewedCount = useMemo(
    () => queue.filter((item) => decisions[item.id] !== undefined).length,
    [queue, decisions],
  );
  const approvedCount = useMemo(
    () => queue.filter((item) => decisions[item.id]?.status === 'approved').length,
    [queue, decisions],
  );

  const nextItem = useMemo(
    () => queue.find((item) => decisions[item.id] === undefined) ?? null,
    [queue, decisions],
  );

  const balance = useMemo(
    () => (showBalance ? computeBalanceReport(queue, decisions) : null),
    [showBalance, queue, decisions],
  );

  const commitDecision = (itemId: string, decision: ReviewDecision) => {
    setExportNote(null);
    const updated: ReviewMap = { ...decisions, [itemId]: decision };
    setDecisions(updated);
    saveReviewDecisions(updated);
    setHistory((prev) => [...prev, itemId]);
  };

  const handleUndo = () => {
    const lastId = history[history.length - 1];
    if (!lastId) return;
    setExportNote(null);
    const updated: ReviewMap = { ...decisions };
    delete updated[lastId];
    setDecisions(updated);
    saveReviewDecisions(updated);
    setHistory((prev) => prev.slice(0, -1));
  };

  const handleReset = () => {
    setExportNote(null);
    setDecisions({});
    saveReviewDecisions({});
    setHistory([]);
    setShowBalance(false);
  };

  const handleExport = () => {
    const exported = buildApprovedExport(queue, decisions);
    const blob = new Blob([JSON.stringify(exported, null, 2) + '\n'], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'photo-room-approved.json';
    a.click();
    URL.revokeObjectURL(url);
    setExportNote(STRINGS.reviewExported(exported.length));
  };

  return (
    <div
      className="desk-grain flex min-h-dvh w-full flex-col justify-between px-4 py-4 sm:px-6 sm:py-6"
      data-testid="blind-review"
    >
      {/* Top bar */}
      <header className="mx-auto flex w-full max-w-[520px] items-center justify-between gap-3 border-b border-[#2A2D24] pb-3">
        <button
          type="button"
          onClick={onExit}
          className="flex min-h-[44px] items-center gap-1.5 font-mono text-xs text-[#C7C1B2] hover:text-[#EDE6D6]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{STRINGS.reviewBack}</span>
        </button>

        <span className="font-display text-base font-extrabold tracking-tight text-[#EDE6D6]">
          {STRINGS.reviewTitle}
        </span>

        <span className="font-mono text-xs text-[#FFD400] tabular-nums">
          {reviewedCount}/{queue.length}
        </span>
      </header>

      {/* Main blind stage OR balance report */}
      <main className="mx-auto flex w-full max-w-[520px] flex-1 flex-col items-center justify-center py-4">
        {showBalance && balance ? (
          <div className="w-full space-y-5" data-testid="balance-panel">
            <div className="border-b border-[#2A2D24] pb-3">
              <h1 className="font-display text-3xl font-extrabold text-[#EDE6D6]">
                {STRINGS.reviewBalanceHeading}
              </h1>
              <p className="mt-1 font-mono text-xs text-[#A49E90]">
                {STRINGS.reviewBalanceHint}
              </p>
            </div>

            {balance.warnings.length > 0 && (
              <div className="border border-[#FFD400] bg-[#171914] p-3">
                <p className="font-mono text-xs font-semibold text-[#FFD400]">
                  {STRINGS.reviewBalanceWarnings}
                </p>
                <ul className="mt-2 space-y-1.5 font-mono text-xs text-[#EDE6D6]">
                  {balance.warnings.map((w, i) => (
                    <li key={i}>• {w}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 border-b border-[#2A2D24] pb-4 font-mono text-xs">
              <div>
                <p className="font-display text-lg font-extrabold text-[#EDE6D6]">REAL</p>
                <p className="mt-1 text-[#C7C1B2] tabular-nums">Total: {balance.real.total}</p>
                <p className="text-[#C7C1B2] tabular-nums">Approved: {balance.real.approved}</p>
                <p className="text-[#C7C1B2] tabular-nums">Dropped: {balance.real.dropped}</p>
                <p className="text-[#C7C1B2] tabular-nums">
                  E / M / H: {balance.real.easy} / {balance.real.medium} / {balance.real.hard}
                </p>
                <p className="mt-1 text-[#EDE6D6] tabular-nums">Avg KB: {balance.real.avgKb}</p>
                <p className="text-[#EDE6D6] tabular-nums">Avg Luma: {balance.real.avgLuma}</p>
              </div>
              <div>
                <p className="font-display text-lg font-extrabold text-[#FFD400]">AI</p>
                <p className="mt-1 text-[#C7C1B2] tabular-nums">Total: {balance.ai.total}</p>
                <p className="text-[#C7C1B2] tabular-nums">Approved: {balance.ai.approved}</p>
                <p className="text-[#C7C1B2] tabular-nums">Dropped: {balance.ai.dropped}</p>
                <p className="text-[#C7C1B2] tabular-nums">
                  E / M / H: {balance.ai.easy} / {balance.ai.medium} / {balance.ai.hard}
                </p>
                <p className="mt-1 text-[#EDE6D6] tabular-nums">Avg KB: {balance.ai.avgKb}</p>
                <p className="text-[#EDE6D6] tabular-nums">Avg Luma: {balance.ai.avgLuma}</p>
              </div>
            </div>

            <div className="font-mono text-xs">
              <p className="text-[#A49E90]">{STRINGS.reviewSourcesLabel}</p>
              <div className="mt-2 space-y-1">
                {balance.sources.map((s) => (
                  <div key={s.name} className="flex justify-between text-[#C7C1B2] tabular-nums">
                    <span>{s.name}</span>
                    <span>
                      {s.approved} approved / {s.count} collected
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : nextItem ? (
          <div className="flex w-full flex-col items-center gap-4">
            <p className="text-center font-mono text-xs text-[#B8B2A3]">
              {STRINGS.reviewBlindNote}
            </p>

            {/* Strictly blind evidence card: no isAI, source, author, device, size, or filename */}
            <div className="w-full max-w-[330px] bg-[#EDE6D6] p-2.5 pb-3 shadow-[0_18px_40px_rgba(0,0,0,0.65)]">
              <div className="relative aspect-square w-full overflow-hidden bg-[#171914]">
                <img
                  src={nextItem.file}
                  alt={STRINGS.roundLabel(reviewedCount + 1)}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="mt-2 flex items-center justify-between px-0.5 font-mono text-[11px] font-medium text-[#1A1B17] tabular-nums">
                <span>
                  {STRINGS.reviewCardLabel(reviewedCount + 1, queue.length)}
                </span>
                <span>{STRINGS.reviewAnswerHidden}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="w-full text-center">
            <h1 className="font-display text-4xl font-extrabold text-[#EDE6D6]">
              {STRINGS.reviewDoneTitle}
            </h1>
            <p className="mt-2 font-mono text-sm text-[#C7C1B2] tabular-nums">
              {STRINGS.reviewDoneNote(approvedCount, queue.length)}
            </p>
          </div>
        )}
      </main>

      {/* Bottom controls */}
      <footer className="mx-auto w-full max-w-[520px] space-y-3">
        {!showBalance && nextItem && (
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => commitDecision(nextItem.id, { status: 'dropped' })}
              className="min-h-[52px] border-2 border-[#6B675C] bg-[#171914] font-display text-base font-extrabold text-[#C7C1B2] hover:opacity-90"
            >
              {STRINGS.reviewBtnDrop}
            </button>
            <button
              type="button"
              onClick={() => commitDecision(nextItem.id, { status: 'approved', difficulty: 1 })}
              className="min-h-[52px] border-2 border-[#EDE6D6]/75 bg-[#171914] font-display text-base font-extrabold text-[#EDE6D6] hover:opacity-90"
            >
              {STRINGS.reviewBtnEasy}
            </button>
            <button
              type="button"
              onClick={() => commitDecision(nextItem.id, { status: 'approved', difficulty: 2 })}
              className="min-h-[52px] border-2 border-[#FFD400] bg-[#171914] font-display text-base font-extrabold text-[#FFD400] hover:bg-[#FFD400]/15"
            >
              {STRINGS.reviewBtnMedium}
            </button>
            <button
              type="button"
              onClick={() => commitDecision(nextItem.id, { status: 'approved', difficulty: 3 })}
              className="min-h-[52px] border-2 border-[#EDE6D6] bg-[#171914] font-display text-base font-extrabold text-[#EDE6D6] hover:bg-[#EDE6D6]/15"
            >
              {STRINGS.reviewBtnHard}
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2A2D24] pt-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={history.length === 0}
              onClick={handleUndo}
              className="flex min-h-[44px] items-center gap-1.5 border border-[#2A2D24] px-3 font-mono text-xs text-[#C7C1B2] hover:border-[#EDE6D6] hover:text-[#EDE6D6] disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{STRINGS.reviewUndo}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowBalance((v) => !v)}
              className="min-h-[44px] border border-[#2A2D24] px-3 font-mono text-xs text-[#C7C1B2] hover:border-[#FFD400] hover:text-[#FFD400]"
            >
              {showBalance ? STRINGS.reviewHideBalance : STRINGS.reviewShowBalance}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="flex min-h-[44px] items-center gap-1.5 px-2.5 font-mono text-xs text-[#A49E90] hover:text-[#EDE6D6]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{STRINGS.reviewReset}</span>
            </button>

            <button
              type="button"
              disabled={approvedCount === 0}
              onClick={handleExport}
              className="flex min-h-[44px] items-center gap-1.5 bg-[#FFD400] px-3.5 font-mono text-xs font-semibold text-[#0E0F0C] hover:bg-[#ffe042] disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{STRINGS.reviewExport}</span>
            </button>
          </div>
        </div>

        {exportNote && (
          <p className="text-center font-mono text-xs text-[#FFD400]">{exportNote}</p>
        )}
      </footer>
    </div>
  );
}
