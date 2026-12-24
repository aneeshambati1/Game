import { useEffect, useRef } from 'react';
import { Check, X } from 'lucide-react';
import type { ShowdownRound, RoundOutcome } from '../game/arenaTypes';
import type { RoundPhase } from '../game/rules';

interface ShowdownViewProps {
  round: ShowdownRound;
  phase: RoundPhase;
  pickedSide: 'left' | 'right' | null;
  outcome: RoundOutcome | null;
  autoAdvancing?: boolean;
  onPickSide: (side: 'left' | 'right') => void;
  onAdvance: () => void;
  onBrokenImage?: () => void;
  onContentVisible?: () => void;
}

export function ShowdownView({
  round,
  phase,
  pickedSide,
  outcome,
  autoAdvancing = false,
  onPickSide,
  onAdvance,
  onBrokenImage,
  onContentVisible,
}: ShowdownViewProps) {
  const leftImgRef = useRef<HTMLImageElement | null>(null);
  const rightImgRef = useRef<HTMLImageElement | null>(null);
  const loadedRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const visibleFiredRef = useRef(false);
  const brokenFiredRef = useRef(false);
  const onBrokenRef = useRef(onBrokenImage);
  const onVisibleRef = useRef(onContentVisible);
  onBrokenRef.current = onBrokenImage;
  onVisibleRef.current = onContentVisible;

  useEffect(() => {
    const leftDone = Boolean(leftImgRef.current?.complete && leftImgRef.current.naturalWidth > 0);
    const rightDone = Boolean(rightImgRef.current?.complete && rightImgRef.current.naturalWidth > 0);
    loadedRef.current = { left: leftDone, right: rightDone };
    visibleFiredRef.current = false;
    brokenFiredRef.current = false;
    if (leftDone && rightDone) {
      visibleFiredRef.current = true;
      onVisibleRef.current?.();
      return;
    }
    if (phase !== 'ready' || !onBrokenRef.current) return;
    const id = window.setTimeout(() => {
      if ((!loadedRef.current.left || !loadedRef.current.right) && !brokenFiredRef.current) {
        brokenFiredRef.current = true;
        onBrokenRef.current?.();
      }
    }, 3000);
    return () => window.clearTimeout(id);
  }, [round.left.id, round.right.id, phase]);

  const renderCard = (side: 'left' | 'right') => {
    const item = side === 'left' ? round.left : round.right;
    const isPicked = pickedSide === side;
    const tilt = side === 'left' ? '-1.5deg' : '1.4deg';
    const showStamp = phase === 'stamped' && outcome !== null;
    const stampIsForged = item.isAI;
    const isPickedWrong = isPicked && outcome && !outcome.correct;
    const isPickedRight = isPicked && outcome && outcome.correct;

    // Green/red strictly signal whether the player's pick was right or wrong.
    // The unpicked card always uses a neutral stamp.
    const stampColor = isPickedRight
      ? '#7CFFCB'
      : isPickedWrong
        ? '#FF3B30'
        : '#EDE6D6';

    return (
      /* Outer non-rotated wrapper keeps press/scale smooth without snapping tilt to 0deg */
      <div
        className={`w-full transition-transform duration-150 ${
          phase === 'ready' ? 'hover:-translate-y-0.5 active:scale-[0.97]' : ''
        }`}
      >
        <button
          type="button"
          data-testid={`showdown-${side}`}
          aria-label={`Select ${side === 'left' ? 'A' : 'B'} as AI`}
          onClick={() => {
            if (phase === 'ready') onPickSide(side);
            else if (phase === 'stamped') onAdvance();
          }}
          style={{ transform: `rotate(${tilt})` }}
          className={`evidence-tilt-reset relative flex w-full cursor-pointer flex-col bg-[#EDE6D6] p-1.5 pb-2.5 text-left shadow-[0_14px_30px_rgba(0,0,0,0.62)] ${
            isPickedWrong
              ? 'ring-[3px] ring-[#FF3B30]'
              : isPickedRight
                ? 'ring-[3px] ring-[#7CFFCB]'
                : ''
          }`}
        >
          <div className="relative aspect-square w-full overflow-hidden bg-[#171914]">
            <img
              ref={side === 'left' ? leftImgRef : rightImgRef}
              src={item.file}
              alt={`Showdown ${side} print`}
              referrerPolicy="no-referrer"
              draggable={false}
              onLoad={() => {
                loadedRef.current[side] = true;
                if (loadedRef.current.left && loadedRef.current.right && !visibleFiredRef.current) {
                  visibleFiredRef.current = true;
                  onVisibleRef.current?.();
                }
              }}
              onError={() => {
                if (!brokenFiredRef.current && onBrokenRef.current) {
                  brokenFiredRef.current = true;
                  onBrokenRef.current();
                }
              }}
              className="h-full w-full object-cover"
            />

            {/* Neutral scan sweep on tapped print (0-450ms) */}
            {phase === 'scanning' && isPicked && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden bg-[#EDE6D6]/10"
              >
                <div className="animate-uv-sweep h-full w-full">
                  <div className="h-1.5 w-full bg-[#EDE6D6] shadow-[0_0_20px_5px_rgba(237,230,214,0.65)]" />
                  <div className="h-16 w-full bg-gradient-to-b from-[#EDE6D6]/35 to-transparent" />
                </div>
              </div>
            )}

            {/* Stamp on reveal */}
            {showStamp && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0E0F0C]/35">
                <div
                  data-testid={isPicked ? 'verdict-stamp' : undefined}
                  style={{
                    borderColor: stampColor,
                    color: stampColor,
                  }}
                  className="animate-stamp-slam flex flex-col items-center border-[3px] bg-[#0E0F0C] px-3 py-1.5"
                >
                  <span className="font-display text-lg font-extrabold leading-none tracking-wide">
                    {stampIsForged ? 'FORGED' : 'REAL'}
                  </span>
                  {isPicked && (
                    <span className="mt-1 flex items-center gap-1 font-mono text-[10px] font-semibold text-[#EDE6D6]">
                      {outcome.correct ? (
                        <Check className="h-3 w-3 text-[#7CFFCB] stroke-[3]" aria-hidden="true" />
                      ) : (
                        <X className="h-3 w-3 text-[#FF3B30] stroke-[3]" aria-hidden="true" />
                      )}
                      {outcome.correct ? 'RIGHT' : 'WRONG'}
                    </span>
                  )}
                </div>
              </div>
            )}

            {phase === 'stamped' && autoAdvancing && isPicked && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-0 right-0 h-1 bg-[#0E0F0C]/60"
              >
                <div className="animate-advance-bar h-full w-full bg-[#FFD400]" />
              </div>
            )}
          </div>

          <div className="mt-1.5 flex items-center justify-between px-0.5 font-mono text-[10px] font-medium text-[#1A1B17]">
            <span>{side === 'left' ? 'A' : 'B'}</span>
            <span className="text-[#565248] tabular-nums">#{item.id.slice(0, 4).toUpperCase()}</span>
          </div>
        </button>
      </div>
    );
  };

  return (
    <div
      className={`grid w-full max-w-[440px] grid-cols-2 items-center gap-3 px-1 ${
        phase === 'stamped' && outcome ? 'animate-desk-shake' : ''
      }`}
    >
      {renderCard('left')}
      {renderCard('right')}
    </div>
  );
}
