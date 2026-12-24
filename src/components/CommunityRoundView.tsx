import { useEffect, useRef, useState } from 'react';
import { BookOpen, Check, Globe, Image as ImageIcon, X } from 'lucide-react';
import type { CommunityRound, RoundOutcome } from '../game/arenaTypes';
import type { RoundPhase } from '../game/rules';
import { getCachedSubmissionMedia } from '../lib/community';

interface CommunityRoundViewProps {
  round: CommunityRound;
  phase: RoundPhase;
  outcome: RoundOutcome | null;
  autoAdvancing?: boolean;
  onAdvance: () => void;
  onBrokenImage?: () => void;
  onContentVisible?: () => void;
}

const KIND_META = {
  photo: { label: 'COMMUNITY PHOTO', Icon: ImageIcon },
  website: { label: 'COMMUNITY SITE', Icon: Globe },
  wikipedia: { label: 'COMMUNITY WIKI', Icon: BookOpen },
} as const;

export function CommunityRoundView({
  round,
  phase,
  outcome,
  autoAdvancing = false,
  onAdvance,
  onBrokenImage,
  onContentVisible,
}: CommunityRoundViewProps) {
  const { submission } = round;
  const { label, Icon } = KIND_META[submission.kind];
  const imgSrc =
    submission.mediaDataUrl ||
    getCachedSubmissionMedia(submission.id) ||
    submission.mediaUrl ||
    null;
  const needsImage = submission.kind === 'photo' || submission.kind === 'wikipedia';

  const [imgReady, setImgReady] = useState(false);

  const accuracyPct =
    submission.totalGuesses > 0
      ? Math.round((submission.correctGuesses / submission.totalGuesses) * 100)
      : null;

  const imgRef = useRef<HTMLImageElement | null>(null);
  const imgLoadedRef = useRef(false);
  const brokenFiredRef = useRef(false);
  const onBrokenRef = useRef(onBrokenImage);
  const onVisibleRef = useRef(onContentVisible);
  onBrokenRef.current = onBrokenImage;
  onVisibleRef.current = onContentVisible;

  useEffect(() => {
    setImgReady(false);
    imgLoadedRef.current = false;
    brokenFiredRef.current = false;
  }, [submission.id]);

  // Phase 1: wait for non-photo content immediately, or for photo source + image load within 3s each
  useEffect(() => {
    if (phase !== 'ready') return;

    if (!needsImage) {
      onVisibleRef.current?.();
      return;
    }

    if (!imgSrc && !submission.hasMedia) {
      if (!brokenFiredRef.current) {
        brokenFiredRef.current = true;
        onBrokenRef.current?.();
      }
      return;
    }

    if (!imgSrc && submission.hasMedia) {
      // Waiting on Firestore submissionMedia/{id} blob fetch: swap cleanly if unavailable after 3s
      const fetchWaitId = window.setTimeout(() => {
        if (!brokenFiredRef.current) {
          brokenFiredRef.current = true;
          onBrokenRef.current?.();
        }
      }, 3000);
      return () => window.clearTimeout(fetchWaitId);
    }

    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setImgReady(true);
      imgLoadedRef.current = true;
      onVisibleRef.current?.();
      return;
    }

    const decodeTimeoutId = window.setTimeout(() => {
      if (!imgLoadedRef.current && !brokenFiredRef.current) {
        brokenFiredRef.current = true;
        onBrokenRef.current?.();
      }
    }, 3000);
    return () => window.clearTimeout(decodeTimeoutId);
  }, [submission.id, submission.kind, submission.hasMedia, imgSrc, needsImage, phase]);

  return (
    <div
      data-testid="community-round-card"
      onClick={() => {
        if (phase === 'stamped') onAdvance();
      }}
      className={`relative w-full max-w-[400px] overflow-hidden border-2 border-[#EDE6D6] bg-[#161813] shadow-[0_18px_40px_rgba(0,0,0,0.68)] ${
        phase === 'stamped' ? 'cursor-pointer animate-desk-shake' : ''
      }`}
    >
      {/* Public submitter attribution: this is the account that shared the item, not necessarily its photographer. */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-[#2A2D24] bg-[#0E0F0C] px-3.5 py-2 font-mono text-[10px] tracking-[0.08em] text-[#A49E90]">
        <span className="flex min-w-0 items-center gap-1.5 font-semibold text-[#FFD400]">
          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{label}</span>
        </span>
        <span
          className="min-w-0 max-w-full truncate text-right"
          title={submission.authorName || 'Community member'}
        >
          <span className="text-[#777366]">SUBMITTED BY </span>
          <strong className="font-bold text-[#EDE6D6]">{submission.authorName?.trim() || 'Community member'}</strong>
        </span>
      </div>

      {/* Body */}
      <div className="relative p-3.5 sm:p-4">
        {needsImage && (
          <div className="relative mx-auto aspect-square w-full overflow-hidden bg-[#0E0F0C]">
            {imgSrc ? (
              <img
                ref={imgRef}
                src={imgSrc}
                alt={submission.title}
                referrerPolicy="no-referrer"
                draggable={false}
                onLoad={() => {
                  setImgReady(true);
                  if (!imgLoadedRef.current) {
                    imgLoadedRef.current = true;
                    onVisibleRef.current?.();
                  }
                }}
                onError={() => {
                  if (!brokenFiredRef.current && onBrokenRef.current) {
                    brokenFiredRef.current = true;
                    onBrokenRef.current();
                  }
                }}
                className={`h-full w-full object-contain transition-opacity duration-150 ${
                  imgReady ? 'opacity-100' : 'opacity-0'
                }`}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center font-mono text-[11px] text-[#8A8578]">
                Loading photo...
              </div>
            )}
          </div>
        )}

        <h2
          className={`${
            needsImage ? 'mt-2.5' : ''
          } font-display text-lg font-extrabold leading-tight text-[#EDE6D6] sm:text-xl`}
        >
          {submission.title}
        </h2>

        {submission.content ? (
          <p className="mt-2 whitespace-pre-line font-mono text-xs leading-relaxed text-[#C7C1B2]">
            {submission.content}
          </p>
        ) : (submission.kind === 'website' || submission.kind === 'wikipedia') && phase === 'ready' ? (
          <p className="mt-2 font-mono text-[11px] text-[#8A8578]">
            Submitted {submission.kind === 'wikipedia' ? 'encyclopedia entry' : 'website'} — source link unlocks after guessing.
          </p>
        ) : null}

        {phase === 'stamped' && accuracyPct !== null && (
          <p className="mt-2.5 font-mono text-[10px] text-[#A49E90]">
            Community stats: {submission.correctGuesses}/{submission.totalGuesses} guessed right ({accuracyPct}%)
          </p>
        )}

        {/* Neutral scan sweep */}
        {phase === 'scanning' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden bg-[#EDE6D6]/10"
          >
            <div className="animate-uv-sweep h-full w-full">
              <div className="h-1.5 w-full bg-[#EDE6D6]" />
              <div className="h-20 w-full bg-gradient-to-b from-[#EDE6D6]/35 to-transparent" />
            </div>
          </div>
        )}

        {/* Stamp reveal */}
        {phase === 'stamped' && outcome && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0E0F0C]/55">
            <div
              data-testid="verdict-stamp"
              style={{
                borderColor: outcome.correct ? '#7CFFCB' : '#FF3B30',
                color: outcome.correct ? '#7CFFCB' : '#FF3B30',
              }}
              className="animate-stamp-slam flex flex-col items-center border-[4px] bg-[#0E0F0C] px-5 py-2 shadow-[0_12px_28px_rgba(0,0,0,0.7)]"
            >
              <span className="font-display text-3xl font-extrabold leading-none tracking-[0.06em]">
                {submission.isAI ? 'FORGED / AI' : 'REAL'}
              </span>
              <span className="mt-1 flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-[0.15em] text-[#EDE6D6]">
                {outcome.correct ? (
                  <Check className="h-3.5 w-3.5 text-[#7CFFCB] stroke-[3]" aria-hidden="true" />
                ) : (
                  <X className="h-3.5 w-3.5 text-[#FF3B30] stroke-[3]" aria-hidden="true" />
                )}
                {outcome.correct ? 'RIGHT' : 'WRONG'}
              </span>
            </div>
          </div>
        )}

        {phase === 'stamped' && autoAdvancing && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 right-0 h-1.5 bg-[#0E0F0C]/60"
          >
            <div className="animate-advance-bar h-full w-full bg-[#FFD400]" />
          </div>
        )}
      </div>
    </div>
  );
}
