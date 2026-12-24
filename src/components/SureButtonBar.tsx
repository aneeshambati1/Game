import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { GuessChoice } from '../game/rules';

interface SureButtonBarProps {
  disabled: boolean;
  aiLabel?: string;
  realLabel?: string;
  showHoldHint: boolean;
  onGuess: (choice: GuessChoice, isSure: boolean) => void;
}

const TAP_GRACE_MS = 140; // Prevents hold fill flash on ordinary quick taps
const HOLD_MS = 620;

/**
 * Dual thumb-reach AI / REAL buttons with identical neutral styling before guessing:
 * - Zero green/red pre-answer cues (green/red are strictly reserved for right/wrong verdicts)
 * - Normal tap responds immediately; hold 620ms fills via transform: scaleX for 2x stakes
 * - Pointer capture prevents accidental cancellations on tiny thumb drift
 */
export function SureButtonBar({
  disabled,
  aiLabel = 'AI',
  realLabel = 'REAL',
  showHoldHint,
  onGuess,
}: SureButtonBarProps) {
  const [holding, setHolding] = useState<GuessChoice | null>(null);
  const [progress, setProgress] = useState(0);

  const startRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const committedRef = useRef(false);
  const activeChoiceRef = useRef<GuessChoice | null>(null);
  const suppressClickRef = useRef(false);

  const armClickSuppress = () => {
    suppressClickRef.current = true;
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 150);
  };

  const stopHold = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    startRef.current = null;
    pointerIdRef.current = null;
    activeChoiceRef.current = null;
    setHolding(null);
    setProgress(0);
  };

  useEffect(() => stopHold, []);

  const beginHold = (choice: GuessChoice, e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || activeChoiceRef.current !== null) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    pointerIdRef.current = e.pointerId;
    activeChoiceRef.current = choice;
    committedRef.current = false;
    startRef.current = performance.now();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore unsupported capture
    }

    const tick = () => {
      if (startRef.current === null || activeChoiceRef.current !== choice) return;
      const elapsed = performance.now() - startRef.current;

      if (elapsed >= TAP_GRACE_MS) {
        setHolding(choice);
        const ratio = Math.min(1, (elapsed - TAP_GRACE_MS) / (HOLD_MS - TAP_GRACE_MS));
        setProgress(ratio);

        if (ratio >= 1 && !committedRef.current) {
          committedRef.current = true;
          armClickSuppress();
          stopHold();
          onGuess(choice, true);
          return;
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const endHold = (choice: GuessChoice, e: React.PointerEvent<HTMLButtonElement>) => {
    if (activeChoiceRef.current !== choice || pointerIdRef.current !== e.pointerId) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    const wasCommitted = committedRef.current;
    stopHold();
    if (!wasCommitted && !disabled) {
      armClickSuppress();
      onGuess(choice, false);
    }
  };

  const cancelHold = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    stopHold();
  };

  const handleFallbackClick = (choice: GuessChoice) => {
    if (disabled || suppressClickRef.current) return;
    stopHold();
    onGuess(choice, false);
  };

  const neutralBtnClass =
    'relative flex min-h-[56px] flex-col items-center justify-center overflow-hidden border-2 border-[#EDE6D6]/75 bg-[#171914] px-3 py-2 text-[#EDE6D6] transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45';

  return (
    <div className="grid grid-cols-2 gap-3">
      <button
        type="button"
        data-testid="guess-ai"
        disabled={disabled}
        aria-label={`Guess ${aiLabel} (tap, or hold for double stakes)`}
        onPointerDown={(e) => beginHold('ai', e)}
        onPointerUp={(e) => endHold('ai', e)}
        onPointerCancel={cancelHold}
        onClick={() => handleFallbackClick('ai')}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
            e.preventDefault();
            armClickSuppress();
            onGuess('ai', false);
          }
        }}
        className={neutralBtnClass}
      >
        {holding === 'ai' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 origin-left bg-[#FFD400]/25"
            style={{ transform: `scaleX(${progress})` }}
          />
        )}
        <span className="relative flex items-center gap-1.5 font-display text-xl font-extrabold leading-none tracking-wide text-[#EDE6D6]">
          <ArrowLeft className="h-4 w-4 stroke-[2.75]" aria-hidden="true" />
          <span>{holding === 'ai' && progress > 0.25 ? '2× SURE' : aiLabel}</span>
        </span>
        <span className="relative mt-1 font-mono text-[10px] tracking-[0.06em] text-[#B8B2A3]">
          {showHoldHint ? 'HOLD = 2×' : `LEFT · ${aiLabel}`}
        </span>
      </button>

      <button
        type="button"
        data-testid="guess-real"
        disabled={disabled}
        aria-label={`Guess ${realLabel} (tap, or hold for double stakes)`}
        onPointerDown={(e) => beginHold('real', e)}
        onPointerUp={(e) => endHold('real', e)}
        onPointerCancel={cancelHold}
        onClick={() => handleFallbackClick('real')}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
            e.preventDefault();
            armClickSuppress();
            onGuess('real', false);
          }
        }}
        className={neutralBtnClass}
      >
        {holding === 'real' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 origin-left bg-[#FFD400]/25"
            style={{ transform: `scaleX(${progress})` }}
          />
        )}
        <span className="relative flex items-center gap-1.5 font-display text-xl font-extrabold leading-none tracking-wide text-[#EDE6D6]">
          <span>{holding === 'real' && progress > 0.25 ? '2× SURE' : realLabel}</span>
          <ArrowRight className="h-4 w-4 stroke-[2.75]" aria-hidden="true" />
        </span>
        <span className="relative mt-1 font-mono text-[10px] tracking-[0.06em] text-[#B8B2A3]">
          {showHoldHint ? 'HOLD = 2×' : `RIGHT · ${realLabel}`}
        </span>
      </button>
    </div>
  );
}
