import { useMemo, useState } from 'react';
import { ArrowLeft, Download, RotateCcw, Undo2 } from 'lucide-react';
import rawPhotoRoom from '../data/photo-room.json';
import runtimeMedia from '../data/runtime-media.json';
import { isEligiblePhotoSource } from '../game/photoSourcePolicy';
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

const AVAILABLE_REVIEW_FILES = new Set(runtimeMedia.photoFiles);
const ITEMS = (rawPhotoRoom as ReviewSourceItem[]).filter((item) => isEligiblePhotoSource(item) && AVAILABLE_REVIEW_FILES.has(item.file));

export function BlindReviewView({ onExit }: BlindReviewViewProps) {
  const queue = useMemo(() => buildBlindQueue(ITEMS), []);
  const [decisions, setDecisions] = useState<ReviewMap>(() => loadReviewDecisions());
  const [history, setHistory] = useState<string[]>([]);
  const [showBalance, setShowBalance] = useState(false);
  const [exportNote, setExportNote] = useState<string | null>(null);
  const [perceivedLook, setPerceivedLook] = useState<'seems-ai' | 'seems-real' | null>(null);
  const [revealedItemId, setRevealedItemId] = useState<string | null>(null);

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

  const revealedItem = useMemo(() => queue.find((item) => item.id === revealedItemId) ?? null, [queue, revealedItemId]);
  const revealedDecision = revealedItem ? decisions[revealedItem.id] : undefined;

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
    setRevealedItemId(itemId);
    setPerceivedLook(null);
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
    setRevealedItemId(null);
    setPerceivedLook(null);
  };

  const handleReset = () => {
    setExportNote(null);
    setDecisions({});
    saveReviewDecisions({});
    setHistory([]);
    setRevealedItemId(null);
    setPerceivedLook(null);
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
        ) : revealedItem ? (
          <div className="flex w-full flex-col items-center gap-4" data-testid="blind-review-reveal">
            <p className="font-mono text-[10px] tracking-[0.2em] text-[#FFD400]">ANSWER REVEALED</p>
            <div className="w-full max-w-[330px] bg-[#EDE6D6] p-2.5 pb-3">
              <div className="aspect-square w-full overflow-hidden bg-[#171914]">
                <img src={revealedItem.file} alt={revealedItem.subject ?? 'Reviewed photo'} className="h-full w-full object-cover" />
              </div>
              <div className="mt-2 flex items-center justify-between px-0.5 font-mono text-[11px] font-bold text-[#1A1B17]">
                <span>{revealedItem.isAI ? 'AI-GENERATED' : 'HUMAN / REAL'}</span>
                <span>{revealedItem.subject ?? 'PHOTO'}</span>
              </div>
            </div>
            <div className="w-full max-w-[330px] space-y-1 border-y border-[#2A2D24] py-3 font-mono text-[11px] text-[#C7C1B2]">
              <p>Difficulty: <strong className="text-[#EDE6D6]">{revealedDecision?.status === 'approved' ? revealedDecision.difficulty + ' / 5' : 'Dropped'}</strong></p>
              <p>Blind impression: <strong className="text-[#EDE6D6]">{revealedDecision?.status === 'approved' ? (revealedDecision.perceivedLook === 'seems-ai' ? 'Seems AI' : 'Seems real') : 'Not tagged'}</strong></p>
              <p>Creator: {revealedItem.author || 'Not provided'}</p>
              <p>Licence: {revealedItem.license || 'Not provided'}</p>
              <p>Dataset row: {revealedItem.datasetRowId || 'Not captured in legacy record'}</p>
              <p>Asset SHA-256: <span className="break-all">{revealedItem.assetSha256 || 'Unavailable'}</span></p>
              {revealedItem.datasetUrl && <a href={revealedItem.datasetUrl} target="_blank" rel="noopener noreferrer" className="inline-block break-all text-[#FFD400] underline">Open dataset card</a>}
              {revealedItem.source && <a href={revealedItem.source} target="_blank" rel="noopener noreferrer" className="inline-block break-all text-[#FFD400] underline">Open original source</a>}
            </div>
            <button type="button" onClick={() => setRevealedItemId(null)} className="min-h-[48px] w-full max-w-[330px] bg-[#FFD400] font-display text-base font-extrabold text-[#0E0F0C]">CONTINUE TO NEXT ITEM</button>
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
        {!showBalance && nextItem && !revealedItem && (
          <div className="space-y-2">
            <p className="text-center font-mono text-[10px] tracking-wide text-[#B8B2A3]">BLIND IMPRESSION — BEFORE THE ANSWER</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" aria-pressed={perceivedLook === 'seems-ai'} onClick={() => setPerceivedLook('seems-ai')} className={perceivedLook === 'seems-ai' ? 'min-h-[42px] border border-[#FFD400] bg-[#FFD400]/10 px-2 font-mono text-xs font-semibold text-[#FFD400]' : 'min-h-[42px] border border-[#5D5B51] px-2 font-mono text-xs font-semibold text-[#C7C1B2]'}>SEEMS AI</button>
              <button type="button" aria-pressed={perceivedLook === 'seems-real'} onClick={() => setPerceivedLook('seems-real')} className={perceivedLook === 'seems-real' ? 'min-h-[42px] border border-[#FFD400] bg-[#FFD400]/10 px-2 font-mono text-xs font-semibold text-[#FFD400]' : 'min-h-[42px] border border-[#5D5B51] px-2 font-mono text-xs font-semibold text-[#C7C1B2]'}>SEEMS REAL</button>
            </div>
            <p className="text-center font-mono text-[10px] tracking-wide text-[#B8B2A3]">DIFFICULTY — 1 EASIEST · 5 HARDEST</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              <button type="button" onClick={() => commitDecision(nextItem.id, { status: 'dropped' })} className="min-h-[48px] border-2 border-[#6B675C] bg-[#171914] font-display text-sm font-extrabold text-[#C7C1B2] hover:opacity-90">DROP</button>
              {[1,2,3,4,5].map((difficulty) => (
                <button key={difficulty} type="button" disabled={!perceivedLook} onClick={() => commitDecision(nextItem.id, { status: 'approved', difficulty: difficulty as 1|2|3|4|5, perceivedLook: perceivedLook! })} className="min-h-[48px] border-2 border-[#FFD400] bg-[#171914] font-display text-base font-extrabold text-[#FFD400] disabled:opacity-30">{difficulty}</button>
              ))}
            </div>
            <p className="text-center font-mono text-[10px] text-[#8F8A7E]">Drop faces/identifiable people, watermarks, logos, embedded text, obvious synthetic tells or unclear sources.</p>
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
