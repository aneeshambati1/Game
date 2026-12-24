import { useState } from 'react';
import { RotateCcw, Share2, Upload, X } from 'lucide-react';
import { STRINGS } from '../data/strings';
import { MODE_LABELS, type BlindSpotInsight } from '../game/director';
import { GAME_CONFIG } from '../game/rules';
import type { GamePlayStyle } from '../game/adaptive';
import type { RankInfo } from '../game/storage';
import { shouldShowAiImpact, type AiImpactReport } from '../game/aiImpact';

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
  playStyle: GamePlayStyle | null;
  onOpenPrivacy?: () => void;
  aiImpact: AiImpactReport;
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
  playStyle,
  onOpenPrivacy,
  aiImpact,
  rankInfo,
  onRestart,
  onOpenCommunity,
}: CaseFileViewProps) {
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const impactColor =
    aiImpact.score <= 25 ? '#7CFFCB' :
      aiImpact.score <= 50 ? '#FFD400' :
        aiImpact.score <= 75 ? '#FF9B54' : '#FF3B30';

  const handleShareImpact = async () => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 630;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas is unavailable');

      const background = ctx.createLinearGradient(0, 0, 1200, 630);
      background.addColorStop(0, '#171914');
      background.addColorStop(1, '#0E0F0C');
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, 1200, 630);
      ctx.strokeStyle = '#FFD400';
      ctx.lineWidth = 4;
      ctx.strokeRect(36, 36, 1128, 558);

      ctx.fillStyle = '#B8B2A3';
      ctx.font = '700 25px ui-monospace, monospace';
      ctx.fillText('BEAT THE FORGER  /  CASE FILE', 82, 102);
      ctx.fillStyle = '#EDE6D6';
      ctx.font = '800 54px system-ui, sans-serif';
      ctx.fillText('HOW AI-AFFECTED ARE YOU?', 82, 178);

      ctx.fillStyle = '#FFD400';
      ctx.font = '900 82px system-ui, sans-serif';
      ctx.fillText(String(aiImpact.score), 88, 320);
      ctx.fillStyle = '#A49E90';
      ctx.font = '700 23px ui-monospace, monospace';
      ctx.fillText('OUT OF 100', 94, 360);
      ctx.fillStyle = impactColor;
      ctx.font = '800 34px system-ui, sans-serif';
      ctx.fillText(aiImpact.band, 88, 420);

      ctx.lineCap = 'round';
      ctx.lineWidth = 30;
      ctx.strokeStyle = '#30332B';
      ctx.beginPath();
      ctx.arc(865, 335, 180, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = impactColor;
      ctx.beginPath();
      ctx.arc(865, 335, 180, Math.PI, Math.PI + Math.PI * (aiImpact.score / 100));
      ctx.stroke();

      ctx.fillStyle = '#EDE6D6';
      ctx.font = '700 27px system-ui, sans-serif';
      ctx.fillText(aiImpact.playPattern, 88, 500);
      ctx.fillStyle = '#C7C1B2';
      ctx.font = '600 23px ui-monospace, monospace';
      const fooledLabel = aiImpact.mostFooled
        ? 'MOST FOOLED BY  ' + aiImpact.mostFooled.category.toUpperCase()
        : 'NO CATEGORY FOOLED YOU';
      ctx.fillText(fooledLabel, 88, 548);
      ctx.fillStyle = '#8A8578';
      ctx.font = '18px ui-monospace, monospace';
      ctx.fillText('A game score from your answers, not a psychological test.', 88, 580);
      ctx.fillStyle = '#EDE6D6';
      ctx.font = '600 20px ui-monospace, monospace';
      ctx.fillText('GAME SCORE  ' + score + '   ·   ' + itemsSeen + ' ANSWERS', 720, 548);

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('Could not render the result card');
      const file = new File([blob], 'beat-the-forger-ai-impact.png', { type: 'image/png' });

      if (
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: 'My Beat the Forger result',
          text: 'My AI impact score: ' + aiImpact.score + '/100 — ' + aiImpact.band,
        });
        setShareStatus('Result card shared.');
        return;
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setShareStatus('Result card downloaded. You can share the image from your gallery.');
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      setShareStatus('Could not create the share card on this device.');
    }
  };

  return (
    <main
      className="desk-grain flex min-h-dvh w-full flex-col items-center justify-between overflow-y-auto px-5 py-6 sm:justify-center sm:gap-6 sm:py-8"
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

        {/* Answer-only AI impact meter and exportable share card */}
        {shouldShowAiImpact(aiImpact.answerCount) && (
          <section
            data-testid="ai-impact-card"
            className="mt-4 border-b border-[#2A2D24] pb-4"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[11px] font-semibold tracking-[0.12em] text-[#FFD400]">
                HOW AI-AFFECTED ARE YOU?
              </p>
              <span className="font-mono text-[10px] text-[#A49E90] tabular-nums">
                {aiImpact.answerCount} ANSWERS
              </span>
            </div>

            <div
              role="meter"
              aria-label="How AI-affected you were"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={aiImpact.score}
              className="mt-3 border border-[#34372E] bg-[#171914] px-3 py-2.5"
            >
              <div className="relative mx-auto h-[118px] w-full max-w-[260px]">
                <svg viewBox="0 0 220 130" className="absolute inset-0 h-full w-full" aria-hidden="true">
                  <path
                    d="M24 110 A86 86 0 0 1 196 110"
                    fill="none"
                    stroke="#30332B"
                    strokeWidth="15"
                    strokeLinecap="round"
                    pathLength="100"
                  />
                  <path
                    d="M24 110 A86 86 0 0 1 196 110"
                    fill="none"
                    stroke={impactColor}
                    strokeWidth="15"
                    strokeLinecap="round"
                    pathLength="100"
                    strokeDasharray="100"
                    strokeDashoffset={100 - aiImpact.score}
                    style={{ transition: 'stroke-dashoffset 1050ms cubic-bezier(0.2, 0.8, 0.2, 1)' }}
                  />
                </svg>
                <div className="absolute inset-x-0 top-[63px] flex flex-col items-center">
                  <span
                    data-testid="ai-impact-score"
                    className="font-display text-4xl font-extrabold leading-none tabular-nums"
                    style={{ color: impactColor }}
                  >
                    {aiImpact.score}
                  </span>
                  <span className="mt-1 font-mono text-[9px] tracking-[0.12em] text-[#A49E90]">
                    OUT OF 100
                  </span>
                </div>
              </div>
              <p className="mt-0.5 text-center font-display text-xl font-extrabold" style={{ color: impactColor }}>
                {aiImpact.band}
              </p>

              <div className="mt-3 grid grid-cols-4 gap-1">
                {([
                  ['0–25', 'Sharp Eye', 'Sharp Eye'],
                  ['26–50', 'Slightly Fooled', 'Slightly Fooled'],
                  ['51–75', "AI's Got You", "AI's Got You"],
                  ['76–100', 'Fully Cooked', 'Fully Cooked'],
                ] as const).map(([range, label, key]) => {
                  const active = aiImpact.band === key;
                  return (
                    <div
                      key={range}
                      className={`min-w-0 border px-1 py-1.5 text-center font-mono text-[8px] leading-tight ${
                        active
                          ? 'border-[#FFD400] bg-[#FFD400]/10 text-[#FFD400]'
                          : 'border-[#34372E] text-[#8A8578]'
                      }`}
                    >
                      <span className="block tabular-nums">{range}</span>
                      <span className="mt-0.5 block">{label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <p className="mt-3 font-mono text-xs leading-relaxed text-[#EDE6D6]">
              {aiImpact.playPattern}
            </p>
            <p className="mt-1 font-mono text-[11px] leading-relaxed text-[#C7C1B2]">
              {aiImpact.mostFooled
                ? `Most fooled by ${aiImpact.mostFooled.category} · ${aiImpact.mostFooled.wrong}/${aiImpact.mostFooled.attempts} wrong.`
                : 'No content type fooled you in this round.'}
            </p>

            <div
              data-testid="ai-impact-share-card"
              className="mt-3 border border-[#34372E] bg-[#0E0F0C] p-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-[9px] tracking-[0.13em] text-[#A49E90]">
                    BEAT THE FORGER · YOUR RESULT
                  </p>
                  <p className="mt-1 font-display text-2xl font-extrabold leading-none text-[#EDE6D6]">
                    AI IMPACT <span style={{ color: impactColor }}>{aiImpact.score}/100</span>
                  </p>
                  <p className="mt-1 font-mono text-[10px] font-semibold text-[#C7C1B2]">
                    {aiImpact.band.toUpperCase()}
                  </p>
                </div>
                <span className="shrink-0 border border-[#34372E] px-2 py-1 font-mono text-[10px] text-[#A49E90]">
                  {itemsSeen} ROUNDS
                </span>
              </div>
              <div className="mt-3 h-2 overflow-hidden bg-[#30332B]">
                <div
                  className="h-full"
                  style={{
                    width: aiImpact.score + '%',
                    backgroundColor: impactColor,
                    transition: 'width 900ms ease-out',
                  }}
                />
              </div>
              <p className="mt-2 font-mono text-[10px] leading-relaxed text-[#EDE6D6]">
                {aiImpact.playPattern}
              </p>
              <p className="mt-1 font-mono text-[9px] text-[#A49E90]">
                {aiImpact.mostFooled
                  ? 'MOST FOOLED BY ' + aiImpact.mostFooled.category.toUpperCase()
                  : 'NO CATEGORY FOOLED YOU'}
              </p>
              <p className="mt-2 font-mono text-[9px] text-[#777368]">
                A game score from your answers, not a psychological test.
              </p>
            </div>

            <button
              type="button"
              data-testid="share-ai-impact"
              onClick={() => void handleShareImpact()}
              className="mt-2.5 flex min-h-[44px] w-full items-center justify-center gap-2 border border-[#FFD400] bg-[#171914] px-4 font-mono text-[11px] font-bold tracking-[0.08em] text-[#FFD400] transition-colors hover:bg-[#FFD400]/10 active:scale-[0.99]"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              SHARE RESULT CARD
            </button>
            {shareStatus && (
              <p role="status" className="mt-1.5 text-center font-mono text-[10px] text-[#A49E90]">
                {shareStatus}
              </p>
            )}
          </section>
        )}

        {/* Game style derived only from observed game answers */}
        {insight.modesPlayed.length > 0 && (
          <div className="mt-4 border-b border-[#2A2D24] pb-4">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 font-mono text-xs">
              <span className="font-semibold text-[#FFD400]">GAME STYLE · {playStyle?.label ?? "Learning your style"}</span>
              {insight.calibrationNote && (
                <span className="text-[10px] text-[#B8B2A3]">{insight.calibrationNote}</span>
              )}
            </div>
            {playStyle && (
              <p className="mb-2 font-mono text-xs leading-snug text-[#C7C1B2]">
                {playStyle.sampleSize} game answers · {playStyle.accuracyPct}% correct.
              </p>
            )}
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
        {onOpenPrivacy && (
          <button type="button" onClick={onOpenPrivacy} className="min-h-[44px] w-full border border-[#2A2D24] px-3 font-mono text-[10px] text-[#B8B2A3] hover:border-[#FFD400] hover:text-[#FFD400]">PRIVACY & DELETE LOCAL DATA</button>
        )}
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
