import { useEffect, useState, type ReactNode } from 'react';
import { Check, ExternalLink, X } from 'lucide-react';
import { ForgerFace, type FaceMood } from './ForgerFace';
import type { GuessChoice, RoundPhase } from '../game/rules';
import type { RoundOutcome } from '../game/arenaTypes';

interface ImmersiveRoundFrameProps {
  /** Fraction remaining from 1 (full) down to 0 (expired). */
  timerScale: number;
  timerActive: boolean;
  timeLeftSec: number | null;
  phase: RoundPhase;
  outcome: RoundOutcome | null;
  faceMood: FaceMood;
  /** True for 3s on mount; must never block scrolling (pointer-events-none). */
  showLookAroundHint: boolean;
  /** Revealed strictly AFTER answering. */
  revealTitle: string;
  revealCredit: string | null;
  revealLicense: string | null;
  revealDate: string | null;
  revealUrl: string | null;
  revealUrlLabel: string | null;
  revealIsAI: boolean;
  guessEnabled?: boolean;
  sureSelected: boolean;
  onToggleSure: () => void;
  onGuess: (choice: GuessChoice) => void;
  onAdvance: () => void;
  children: ReactNode;
}

/**
 * Full-screen four-sided draining timer frame for Wiki & Website rounds:
 * - Content fills the viewport inside 4 thin GPU-animated edge bars (transform: scaleX / scaleY)
 * - HUMAN and AI buttons sit identically in the top edge beside the reactive SVG face
 * - Before answering: NO title bar, URL, author, date, or source
 * - After answering: reveals full source attribution, license, and clickable discovery link
 * - 3s floating line "Human or AI? Look around." with pointer-events: none
 */
export function ImmersiveRoundFrame({
  timerScale,
  timerActive,
  timeLeftSec,
  phase,
  outcome,
  faceMood,
  showLookAroundHint,
  revealTitle,
  revealCredit,
  revealLicense,
  revealDate,
  revealUrl,
  revealUrlLabel,
  revealIsAI,
  guessEnabled = true,
  sureSelected,
  onToggleSure,
  onGuess,
  onAdvance,
  children,
}: ImmersiveRoundFrameProps) {
  const [hintVisible, setHintVisible] = useState(showLookAroundHint);

  useEffect(() => {
    setHintVisible(showLookAroundHint);
    if (!showLookAroundHint) return;
    const id = window.setTimeout(() => setHintVisible(false), 3000);
    return () => window.clearTimeout(id);
  }, [showLookAroundHint]);

  const clamped = Math.max(0, Math.min(1, timerScale));
  const barColor =
    phase === 'stamped' && outcome
      ? outcome.correct
        ? '#7CFFCB'
        : '#FF3B30'
      : timeLeftSec !== null && timeLeftSec <= 5
        ? '#EDE6D6'
        : '#FFD400';

  const btnClass =
    'flex min-h-[38px] flex-1 items-center justify-center border-2 border-[#EDE6D6]/80 bg-[#171914] px-3 font-display text-sm font-extrabold tracking-wide text-[#EDE6D6] transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45';

  return (
    <div
      data-testid="immersive-frame"
      className="fixed inset-0 z-30 flex h-dvh w-full flex-col bg-[#0E0F0C] p-[5px]"
    >
      {/* Four-sided draining frame (GPU transform-only bars) */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40">
        {/* Top edge */}
        <div className="absolute top-0 right-0 left-0 h-[5px] bg-[#1D201A]">
          <div
            className="h-full w-full origin-left transition-transform duration-100 linear"
            style={{
              transform: `scaleX(${timerActive ? clamped : 1})`,
              backgroundColor: barColor,
            }}
          />
        </div>
        {/* Right edge */}
        <div className="absolute top-0 right-0 bottom-0 w-[5px] bg-[#1D201A]">
          <div
            className="h-full w-full origin-top transition-transform duration-100 linear"
            style={{
              transform: `scaleY(${timerActive ? clamped : 1})`,
              backgroundColor: barColor,
            }}
          />
        </div>
        {/* Bottom edge */}
        <div className="absolute right-0 bottom-0 left-0 h-[5px] bg-[#1D201A]">
          <div
            className="h-full w-full origin-right transition-transform duration-100 linear"
            style={{
              transform: `scaleX(${timerActive ? clamped : 1})`,
              backgroundColor: barColor,
            }}
          />
        </div>
        {/* Left edge */}
        <div className="absolute top-0 bottom-0 left-0 w-[5px] bg-[#1D201A]">
          <div
            className="h-full w-full origin-bottom transition-transform duration-100 linear"
            style={{
              transform: `scaleY(${timerActive ? clamped : 1})`,
              backgroundColor: barColor,
            }}
          />
        </div>
      </div>

      {/* Top edge bar: AI (Left) & HUMAN (Right) neutral buttons beside the reactive face — zero URL/title/author */}
      <div className="flex shrink-0 items-center gap-2 border-b border-[#2A2D24] bg-[#0E0F0C] px-2.5 py-2">
        <button
          type="button"
          data-testid="immersive-ai"
          disabled={phase !== 'ready' || !guessEnabled}
          onClick={() => onGuess('ai')}
          className={btnClass}
        >
          AI
        </button>

        <ForgerFace mood={faceMood} size={38} />

        <button
          type="button"
          data-testid="immersive-human"
          disabled={phase !== 'ready' || !guessEnabled}
          onClick={() => onGuess('real')}
          className={btnClass}
        >
          HUMAN
        </button>
      </div>

      {phase === 'ready' && (
        <div className="flex shrink-0 justify-center border-b border-[#2A2D24] bg-[#0E0F0C] px-2 py-1.5">
          <button
            type="button"
            data-testid="sure-toggle"
            aria-pressed={sureSelected}
            onClick={onToggleSure}
            className={`min-h-[30px] min-w-[132px] border px-3 font-mono text-[10px] font-bold tracking-[0.08em] transition-colors ${
              sureSelected
                ? 'border-[#FFD400] bg-[#FFD400] text-[#0E0F0C]'
                : 'border-[#8A8578] bg-[#171914] text-[#EDE6D6]'
            }`}
          >
            {sureSelected ? '✓ I’M SURE · 2×' : 'I’M SURE'}
          </button>
        </div>
      )}

      {/* Content viewport (scrollable, zero header/address/source chrome before answering) */}
      <div className="relative min-h-0 flex-1 overflow-hidden bg-[#faf9f6]">
        {children}

        {/* Non-blocking 3s intro cue (positioned at bottom so headlines stay clear) */}
        {phase === 'ready' && (
          <div
            aria-live="polite"
            className={`pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2 border border-[#EDE6D6]/75 bg-[#0E0F0C]/92 px-3 py-1.5 font-mono text-[11px] font-medium whitespace-nowrap text-[#EDE6D6] shadow-[0_8px_24px_rgba(0,0,0,0.65)] transition-opacity duration-300 ${
              hintVisible ? 'opacity-100' : 'opacity-0'
            }`}
          >
            Human or AI? Look around.
          </div>
        )}

        {/* Neutral checking sweep (0-450ms) */}
        {phase === 'scanning' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden bg-[#0E0F0C]/15"
          >
            <div className="animate-uv-sweep h-full w-full">
              <div className="h-1.5 w-full bg-[#FFD400]" />
              <div className="h-24 w-full bg-gradient-to-b from-[#FFD400]/30 to-transparent" />
            </div>
          </div>
        )}

        {/* Post-answer reveal overlay: verdict + full source attribution & link */}
        {phase === 'stamped' && outcome && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0E0F0C]/80 p-4">
            <div
              data-testid="verdict-stamp"
              style={{ borderColor: outcome.correct ? '#7CFFCB' : '#FF3B30' }}
              className="animate-stamp-slam flex w-full max-w-[360px] flex-col items-center border-[3px] bg-[#121410] p-5 text-center text-[#EDE6D6] shadow-[0_18px_48px_rgba(0,0,0,0.8)]"
            >
              <div
                style={{ color: outcome.correct ? '#7CFFCB' : '#FF3B30' }}
                className="flex items-center gap-2 font-display text-3xl font-extrabold leading-none"
              >
                {outcome.correct ? (
                  <Check className="h-7 w-7 stroke-[3]" aria-hidden="true" />
                ) : (
                  <X className="h-7 w-7 stroke-[3]" aria-hidden="true" />
                )}
                <span>{outcome.correct ? 'RIGHT' : 'WRONG'}</span>
              </div>

              <p className="mt-2 font-mono text-xs font-semibold tracking-[0.12em] text-[#EDE6D6]">
                {revealIsAI ? 'AI-GENERATED' : 'REAL / HUMAN'}
              </p>

              <div className="mt-3 w-full border-t border-[#2A2D24] pt-3 font-mono text-[11px] leading-relaxed text-[#C7C1B2]">
                <p className="font-semibold text-[#EDE6D6]">{revealTitle}</p>
                {revealCredit && <p className="mt-0.5">{revealCredit}</p>}
                {(revealLicense || revealDate) && (
                  <p className="mt-0.5 text-[10px] text-[#A49E90]">
                    {[revealLicense, revealDate].filter(Boolean).join(' · ')}
                  </p>
                )}
                {outcome.revealTell && (
                  <p className="mt-1.5 text-[#EDE6D6]">{outcome.revealTell}</p>
                )}
                {revealUrl && revealUrlLabel && (
                  <a
                    href={revealUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2.5 inline-flex items-center gap-1.5 font-semibold text-[#FFD400] underline underline-offset-2 hover:opacity-90"
                  >
                    <span>{revealUrlLabel}</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>

              <button
                type="button"
                data-testid="next-round-btn"
                onClick={onAdvance}
                className="mt-4 flex min-h-[48px] w-full items-center justify-center bg-[#FFD400] px-4 font-display text-lg font-extrabold tracking-wide text-[#0E0F0C] transition-transform duration-100 hover:opacity-90 active:scale-[0.98]"
              >
                NEXT
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
