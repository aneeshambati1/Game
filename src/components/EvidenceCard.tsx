import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { EvidenceItem } from '../data/items';
import { STRINGS } from '../data/strings';
import type { GuessChoice, RoundPhase } from '../game/rules';
import { getCardTiltDeg, resolveSwipeDirection } from '../game/rules';

interface EvidenceCardProps {
  item: Pick<EvidenceItem, 'id' | 'file' | 'isAI'>;
  roundNumber: number;
  phase: RoundPhase;
  lastGuess: { correct: boolean; wasAI: boolean } | null;
  showNote: boolean;
  autoAdvancing?: boolean;
  onGuess: (choice: GuessChoice) => void;
  onAdvance: () => void;
  onBrokenImage: () => void;
  onContentVisible?: () => void;
}

export function EvidenceCard({
  item,
  roundNumber,
  phase,
  lastGuess,
  showNote,
  autoAdvancing = false,
  onGuess,
  onAdvance,
  onBrokenImage,
  onContentVisible,
}: EvidenceCardProps) {
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);

  const pointerIdRef = useRef<number | null>(null);
  const startXRef = useRef(0);
  const startTimeRef = useRef(0);
  const movedRef = useRef(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const imgLoadedRef = useRef(false);
  const brokenFiredRef = useRef(false);
  const onBrokenRef = useRef(onBrokenImage);
  const onVisibleRef = useRef(onContentVisible);
  onBrokenRef.current = onBrokenImage;
  onVisibleRef.current = onContentVisible;

  // Reset drag state whenever the active item changes
  useEffect(() => {
    setDragX(0);
    setDragging(false);
    pointerIdRef.current = null;
  }, [item.id, roundNumber]);

  // 3-second load timeout failover with zero penalty (also catches cached preloaded images)
  useEffect(() => {
    imgLoadedRef.current = false;
    brokenFiredRef.current = false;
    if (!item.file || phase !== 'ready') return;
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      imgLoadedRef.current = true;
      onVisibleRef.current?.();
      return;
    }
    const id = window.setTimeout(() => {
      if (!imgLoadedRef.current && !brokenFiredRef.current) {
        brokenFiredRef.current = true;
        onBrokenRef.current();
      }
    }, 3000);
    return () => window.clearTimeout(id);
  }, [item.id, item.file, phase]);

  const baseTilt = getCardTiltDeg(roundNumber - 1);
  const isLocked = phase !== 'ready';
  const dragRotation = dragging ? dragX * 0.045 : 0;
  const totalRotation = phase === 'ready' ? baseTilt + dragRotation : baseTilt;

  // Preview stamp fades in as player swipes past 18px
  const previewChoice: GuessChoice | null =
    phase === 'ready' && Math.abs(dragX) > 18 ? (dragX > 0 ? 'real' : 'ai') : null;
  const previewOpacity = Math.min(1, Math.max(0, (Math.abs(dragX) - 18) / 60));

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase === 'stamped') {
      // Quick tap anywhere on the stamped card advances immediately
      onAdvance();
      return;
    }
    if (phase !== 'ready') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    pointerIdRef.current = e.pointerId;
    startXRef.current = e.clientX;
    startTimeRef.current = performance.now();
    movedRef.current = false;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || pointerIdRef.current !== e.pointerId || phase !== 'ready') return;
    const dx = e.clientX - startXRef.current;
    if (Math.abs(dx) > 4) {
      movedRef.current = true;
    }
    setDragX(dx);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const dx = e.clientX - startXRef.current;
    const elapsed = Math.max(1, performance.now() - startTimeRef.current);
    const velocityX = dx / elapsed;

    pointerIdRef.current = null;
    setDragging(false);

    if (phase === 'ready') {
      const choice = resolveSwipeDirection(dx, velocityX);
      if (choice) {
        setDragX(0);
        onGuess(choice);
        return;
      }
    }
    setDragX(0);
  };

  const borderTint = previewChoice ? '#FFD400' : '#EDE6D6';

  const isStampForged = lastGuess?.wasAI === true;
  const stampText = isStampForged ? STRINGS.stampForged : STRINGS.stampReal;
  const stampColor = lastGuess?.correct ? '#7CFFCB' : '#FF3B30';

  return (
    <div
      className={`relative mt-2 flex w-full items-center justify-center px-2 ${
        phase === 'stamped' && showNote ? 'animate-desk-shake' : ''
      }`}
    >
      <div
        data-testid="evidence-card"
        data-phase={phase}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        style={{
          transform: `translate3d(${dragX}px, 0, 0) rotate(${totalRotation}deg)`,
          transition: dragging
            ? 'none'
            : 'transform 190ms cubic-bezier(0.22, 1, 0.36, 1)',
          borderColor: borderTint,
          touchAction: 'none',
        }}
        className={`evidence-tilt-reset relative w-full max-w-[268px] sm:max-w-[324px] select-none bg-[#EDE6D6] p-2.5 pb-3 shadow-[0_18px_40px_rgba(0,0,0,0.65)] ${
          isLocked ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
        }`}
      >
        {/* Subtle evidence tape strip at top center */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-2.5 left-1/2 h-4 w-16 -translate-x-1/2 -rotate-1 bg-[#D6CCB4]/85"
        />

        {/* Square evidence print viewport (1:1 matches 800x800 WebP spec) */}
        <div className="relative aspect-square w-full overflow-hidden bg-[#73756F]">
          {item.file ? (
            <img
              ref={imgRef}
              src={item.file}
              alt={`${STRINGS.roundLabel(roundNumber)}`}
              referrerPolicy="no-referrer"
              draggable={false}
              onLoad={() => {
                if (!imgLoadedRef.current) {
                  imgLoadedRef.current = true;
                  onVisibleRef.current?.();
                }
              }}
              onError={() => {
                if (!brokenFiredRef.current) {
                  brokenFiredRef.current = true;
                  onBrokenRef.current();
                }
              }}
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              className={`flex h-full w-full flex-col items-center justify-center bg-[#73756F] px-4 text-center transition-opacity duration-150 ${
                phase === 'stamped' ? 'opacity-20' : 'opacity-100'
              }`}
            >
              <div className="border-2 border-dashed border-[#0E0F0C]/45 px-5 py-3">
                <span className="font-display block text-2xl font-extrabold tracking-tight text-[#0E0F0C]">
                  {STRINGS.placeholderLabel}
                </span>
              </div>
              <span className="mt-2.5 font-mono text-[11px] font-medium tracking-wider text-[#0E0F0C]/80 uppercase">
                {STRINGS.placeholderSub}
              </span>
            </div>
          )}

          {/* Drag preview label (neutral until verdict reveals right/wrong) */}
          {previewChoice && (
            <div
              style={{ opacity: previewOpacity }}
              className={`pointer-events-none absolute top-3 ${
                previewChoice === 'real' ? 'left-3 -rotate-6' : 'right-3 rotate-6'
              } flex items-center gap-1.5 border-[3px] border-[#FFD400] bg-[#0E0F0C]/92 px-3 py-1 font-display text-xl font-extrabold tracking-wide text-[#EDE6D6]`}
            >
              <span>{previewChoice === 'real' ? STRINGS.btnReal : STRINGS.btnAi}</span>
            </div>
          )}

          {/* Neutral scan sweep (0-450ms suspense window) */}
          {phase === 'scanning' && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden bg-[#EDE6D6]/10"
            >
              <div className="animate-uv-sweep h-full w-full">
                <div className="h-1.5 w-full bg-[#EDE6D6] shadow-[0_0_24px_6px_rgba(237,230,214,0.65)]" />
                <div className="h-24 w-full bg-gradient-to-b from-[#EDE6D6]/35 to-transparent" />
              </div>
            </div>
          )}

          {/* Rubber stamp reveal at 450ms (shape + word, clear without color) */}
          {phase === 'stamped' && lastGuess && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-[#0E0F0C]/35">
              <div
                data-testid="verdict-stamp"
                style={{
                  borderColor: stampColor,
                  color: stampColor,
                }}
                className="animate-stamp-slam flex flex-col items-center border-[4px] bg-[#0E0F0C] px-6 py-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.65)]"
              >
                <span className="font-display text-4xl font-extrabold leading-none tracking-[0.06em]">
                  {stampText}
                </span>
                <span className="mt-1.5 flex items-center gap-1.5 font-mono text-xs font-semibold tracking-[0.18em] text-[#EDE6D6]">
                  {lastGuess.correct ? (
                    <Check className="h-3.5 w-3.5 text-[#7CFFCB] stroke-[3]" aria-hidden="true" />
                  ) : (
                    <X className="h-3.5 w-3.5 text-[#FF3B30] stroke-[3]" aria-hidden="true" />
                  )}
                  {lastGuess.correct ? STRINGS.badgeRight : STRINGS.badgeWrong}
                </span>
              </div>
            </div>
          )}

          {/* 1600ms auto-advance bar only when auto-advancing */}
          {phase === 'stamped' && autoAdvancing && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 left-0 right-0 h-1.5 bg-[#0E0F0C]/60"
            >
              <div className="animate-advance-bar h-full w-full bg-[#FFD400]" />
            </div>
          )}
        </div>

        {/* Lower archival print margin — neutral exhibit counter only (never reveals answer) */}
        <div className="mt-2.5 flex items-center justify-between px-0.5 font-mono text-[11px] font-medium tracking-[0.08em] text-[#1A1B17]">
          <span className="tabular-nums">{STRINGS.roundLabel(roundNumber)}</span>
          <span className="text-[#4E4A40] tabular-nums">#{item.id.toUpperCase()}</span>
        </div>
      </div>
    </div>
  );
}
