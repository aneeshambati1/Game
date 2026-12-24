import { RotateCcw, Upload, X } from 'lucide-react';
import { STRINGS } from '../data/strings';
import { MODE_LABELS, type BlindSpotInsight } from '../game/director';
import { GAME_CONFIG } from '../game/rules';
import type { RankInfo } from '../game/storage';

interface CaseFileViewProps {
  score: number;
  best: number;
  itemsSeen: number;
  completedRound: boolean;
  isNewBest: boolean;
  foolerLabel: string | null;
  foolerStamp: string | null;
  foolerImage: string | null;
  insight: BlindSpotInsight;
  rankInfo: RankInfo;
  onRestart: () => void;
  onOpenCommunity?: () => void;
}

export function CaseFileView({
  score,
  best,
  itemsSeen,
  completedRound,
  isNewBest,
  foolerLabel,
  foolerStamp,
  foolerImage,
  insight,
  rankInfo,
  onRestart,
  onOpenCommunity,
}: CaseFileViewProps) {
  return (
    <main
      className="desk-grain flex min-h-dvh w-full flex-col items-center justify-between px-5 py-6 sm:justify-center sm:gap-6 sm:py-8"
      data-testid="case-file"
    >
      <div className="flex w-full max-w-[400px] flex-col">
        {/* Case header */}
        <div className="border-b border-[#2A2D24] pb-3.5">
          <p className="font-mono text-xs tracking-[0.14em] text-[#B8B2A3]">
            {STRINGS.appTitle}
          </p>
          <h1 className="mt-1 font-display text-4xl font-extrabold leading-none tracking-tight text-[#EDE6D6]">
            {completedRound ? STRINGS.roundCompleteTitle : STRINGS.caseFileTitle}
          </h1>
        </div>

        {/* Score readout row */}
        <div className="mt-4 grid grid-cols-3 gap-4 border-b border-[#2A2D24] pb-4">
          <div>
            <p className="font-mono text-[11px] tracking-[0.1em] text-[#A49E90]">
              {STRINGS.caseFileScoreLabel}
            </p>
            <p
              className="mt-1 font-display text-4xl font-extrabold leading-none text-[#FFD400] tabular-nums"
              data-testid="final-score"
            >
              {score}
            </p>
          </div>
          <div>
            <p className="font-mono text-[11px] tracking-[0.1em] text-[#A49E90]">
              {STRINGS.caseFileBestLabel}
            </p>
            <p
              className="mt-1 font-display text-4xl font-extrabold leading-none text-[#EDE6D6] tabular-nums"
              data-testid="final-best"
            >
              {best}
            </p>
            {isNewBest && (
              <p className="mt-1 font-mono text-[11px] font-semibold tracking-[0.06em] text-[#FFD400]">
                {STRINGS.caseFileNewBest}
              </p>
            )}
          </div>
          <div>
            <p className="font-mono text-[11px] tracking-[0.1em] text-[#A49E90]">
              {STRINGS.caseFileRoundsLabel}
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold leading-none text-[#EDE6D6] tabular-nums">
              {itemsSeen}/{GAME_CONFIG.roundLength}
            </p>
          </div>
        </div>

        {/* Honest local rank progression (derived strictly from this device's observed checks) */}
        <div
          data-testid="rank-card"
          className="mt-4 border-b border-[#2A2D24] pb-3.5 font-mono"
        >
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[11px] tracking-[0.1em] text-[#A49E90]">
              RANK · {rankInfo.tier.toUpperCase()}
            </span>
            <span className="text-[11px] font-semibold text-[#EDE6D6] tabular-nums">
              {rankInfo.progressPct}%
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden bg-[#1B1E18]">
            <div
              className="h-full w-full origin-left bg-[#EDE6D6]"
              style={{
                transform: `scaleX(${Math.max(0, Math.min(1, rankInfo.progressPct / 100))})`,
              }}
            />
          </div>
          <p className="mt-1 text-[10px] text-[#A49E90]">{rankInfo.nextHint}</p>
        </div>

        {/* Cognitive Blind Spot summary (per-mode accuracy + speed + archetype) */}
        {insight.modesPlayed.length > 0 && (
          <div className="mt-4 border-b border-[#2A2D24] pb-4">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 font-mono text-xs">
              <span className="font-semibold text-[#FFD400]">{insight.archetype}</span>
              {insight.calibrationNote && (
                <span className="text-[10px] text-[#B8B2A3]">{insight.calibrationNote}</span>
              )}
            </div>
            {insight.weakestMode && insight.strongestMode && (
              <p className="font-mono text-xs leading-snug text-[#EDE6D6]">
                Sharpest:{' '}
                <span className="font-semibold text-[#FFD400]">
                  {MODE_LABELS[insight.strongestMode.mode]} {insight.strongestMode.pct}%
                </span>{' '}
                · Blind spot:{' '}
                <span className="font-semibold text-[#C7C1B2]">
                  {MODE_LABELS[insight.weakestMode.mode]} {insight.weakestMode.pct}%
                </span>
              </p>
            )}
            <div className="mt-2.5 space-y-1.5 font-mono text-[11px]">
              {insight.modesPlayed.map((m) => (
                <div key={m.mode} className="flex items-center gap-2">
                  <span className="w-12 shrink-0 text-[#B8B2A3]">
                    {MODE_LABELS[m.mode]}
                  </span>
                  <div className="h-2 flex-1 overflow-hidden bg-[#1B1E18]">
                    <div
                      className="h-full w-full origin-left bg-[#FFD400]"
                      style={{
                        transform: `scaleX(${Math.max(0, Math.min(1, m.pct / 100))})`,
                      }}
                    />
                  </div>
                  <span className="w-9 shrink-0 text-right text-[#EDE6D6] tabular-nums">
                    {m.pct}%
                  </span>
                  <span className="w-9 shrink-0 text-right text-[#8A8578] tabular-nums">
                    {m.avgSec}s
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* The item that fooled the player */}
        {foolerLabel && (
          <div className="mt-4">
            <p className="font-mono text-[11px] tracking-[0.12em] text-[#A49E90]">
              {STRINGS.caseFileFoolerLabel}
            </p>
            <div className="mt-2.5 flex items-center gap-3.5">
              {foolerImage && (
                <div className="relative h-16 w-16 shrink-0 -rotate-2 bg-[#EDE6D6] p-1 shadow-[0_10px_24px_rgba(0,0,0,0.55)]">
                  <img
                    src={foolerImage}
                    alt={STRINGS.caseFileFoolerLabel}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-mono text-xs text-[#C7C1B2]">
                  {foolerLabel}
                </p>
                {foolerStamp && (
                  <p className="mt-1 inline-flex items-center gap-1 border-2 border-[#FF3B30] px-2 py-0.5 font-display text-sm font-extrabold leading-tight tracking-wide text-[#FF3B30]">
                    <X className="h-3.5 w-3.5 stroke-[3]" aria-hidden="true" />
                    <span>{foolerStamp}</span>
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Primary thumb-reach actions */}
      <div className="mt-5 flex w-full max-w-[400px] flex-col gap-2.5">
        <button
          type="button"
          data-start="true"
          data-testid="play-another-round"
          onClick={onRestart}
          className="flex min-h-[56px] w-full items-center justify-center gap-2.5 bg-[#FFD400] px-6 font-display text-xl font-extrabold tracking-wide text-[#0E0F0C] transition-transform duration-150 hover:opacity-90 active:scale-[0.98]"
        >
          <RotateCcw className="h-5 w-5 stroke-[2.75]" aria-hidden="true" />
          <span>{STRINGS.btnAgain}</span>
        </button>
        {onOpenCommunity && (
          <button
            type="button"
            onClick={onOpenCommunity}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 border border-[#2A2D24] bg-[#171914] px-5 font-mono text-xs font-semibold tracking-[0.06em] text-[#EDE6D6] hover:border-[#FFD400] hover:text-[#FFD400]"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>UPLOAD YOUR OWN CHALLENGE</span>
          </button>
        )}
      </div>
    </main>
  );
}
