import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Pause, Play, RotateCcw, Volume2, X } from 'lucide-react';
import type { RoundOutcome, VoiceRound } from '../game/arenaTypes';
import { getCardTiltDeg, TIMING, type RoundPhase } from '../game/rules';
import { STRINGS } from '../data/strings';

interface VoiceRoundViewProps {
  round: VoiceRound;
  phase: RoundPhase;
  outcome: RoundOutcome | null;
  autoAdvancing: boolean;
  paused?: boolean;
  onAdvance: () => void;
  onBrokenMedia: () => void;
  onContentVisible: () => void;
}

const BAR_COUNT = 24;

function buildBarHeights(seedId: string): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seedId.length; i++) {
    hash ^= seedId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < BAR_COUNT; i++) {
    hash = Math.imul(hash ^ (i + 17), 16777619);
    const norm = ((hash >>> 0) % 100) / 100;
    // Gentle envelope tapered at edges
    const edgeWeight = Math.sin(((i + 0.5) / BAR_COUNT) * Math.PI);
    bars.push(0.24 + norm * 0.72 * (0.45 + 0.55 * edgeWeight));
  }
  return bars;
}

function formatClock(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function VoiceRoundView({
  round,
  phase,
  outcome,
  autoAdvancing,
  paused = false,
  onAdvance,
  onBrokenMedia,
  onContentVisible,
}: VoiceRoundViewProps) {
  const { clip, roundNumber } = round;
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const visibleFiredRef = useRef(false);
  const failedFiredRef = useRef(false);

  const [audioReady, setAudioReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [playCount, setPlayCount] = useState(0);
  const [tickPulse, setTickPulse] = useState(0);

  const bars = useMemo(() => buildBarHeights(clip.id), [clip.id]);
  const tiltDeg = getCardTiltDeg(roundNumber);
  const duration = Math.max(1, clip.durationSec);
  const progress = Math.min(1, currentSec / duration);

  const fireVisible = useCallback(() => {
    if (visibleFiredRef.current || failedFiredRef.current) return;
    visibleFiredRef.current = true;
    setAudioReady(true);
    onContentVisible();
  }, [onContentVisible]);

  const fireBroken = useCallback(() => {
    if (failedFiredRef.current || visibleFiredRef.current) return;
    failedFiredRef.current = true;
    onBrokenMedia();
  }, [onBrokenMedia]);

  // Immediately recognize cached/ready audio metadata + 3s failover timer
  useEffect(() => {
    const el = audioRef.current;
    if (el && el.readyState >= 2) {
      fireVisible();
      return;
    }
    if (audioReady || phase !== 'ready' || paused) return;
    const id = window.setTimeout(() => {
      if (!visibleFiredRef.current) fireBroken();
    }, TIMING.loadTimeoutMs);
    return () => window.clearTimeout(id);
  }, [audioReady, phase, paused, fireVisible, fireBroken]);

  // Stop playback when locked into scan/stamp or drawer opens
  useEffect(() => {
    if ((phase !== 'ready' || paused) && audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
  }, [phase, paused]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, []);

  // Subtle GPU scaleY bar motion while playing
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setTickPulse((n) => (n + 1) % 1000);
    }, 120);
    return () => window.clearInterval(id);
  }, [isPlaying]);

  const togglePlay = useCallback(async () => {
    const el = audioRef.current;
    if (!el || phase !== 'ready') return;
    if (el.paused) {
      if (el.ended || el.currentTime >= duration - 0.15) {
        el.currentTime = 0;
        setCurrentSec(0);
      }
      try {
        await el.play();
        setIsPlaying(true);
        setPlayCount((c) => c + 1);
      } catch {
        setIsPlaying(false);
      }
    } else {
      el.pause();
      setIsPlaying(false);
    }
  }, [phase, duration]);

  const replayClip = useCallback(async () => {
    const el = audioRef.current;
    if (!el || phase !== 'ready') return;
    el.currentTime = 0;
    setCurrentSec(0);
    try {
      await el.play();
      setIsPlaying(true);
      setPlayCount((c) => c + 1);
    } catch {
      setIsPlaying(false);
    }
  }, [phase]);

  const showStamp = phase === 'stamped' && outcome !== null;
  const stampText = outcome?.wasAI ? 'AI VOICE' : 'HUMAN VOICE';
  const stampAccent = outcome?.correct ? '#7CFFCB' : '#FF3B30';

  return (
    <div
      data-testid="voice-round-card"
      onClick={phase === 'stamped' ? onAdvance : undefined}
      style={{ transform: `rotate(${tiltDeg}deg)` }}
      className="relative w-full max-w-[390px] border-[10px] border-[#EDE6D6] bg-[#161813] p-4 shadow-[0_18px_40px_rgba(0,0,0,0.68)] sm:border-[12px] sm:p-5"
    >
      <audio
        ref={audioRef}
        src={clip.file}
        preload="auto"
        onLoadedMetadata={fireVisible}
        onCanPlay={fireVisible}
        onError={fireBroken}
        onTimeUpdate={(e) => setCurrentSec(e.currentTarget.currentTime)}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentSec(duration);
        }}
        className="hidden"
      />

      {/* Tape header strip (no author/title/source before answer!) */}
      <div className="flex items-center justify-between border-b border-[#EDE6D6]/15 pb-2.5 font-mono text-[10px] tracking-[0.1em] text-[#B8B2A3]">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#FFD400]">
          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
          AUDIO EVIDENCE
        </span>
        <span className="tabular-nums">
          {formatClock(currentSec)} / {formatClock(duration)}
        </span>
      </div>

      {/* Waveform bar rack (GPU transform: scaleY only) */}
      <div
        aria-hidden="true"
        className="mt-4 flex h-20 items-center justify-between gap-[3px] bg-[#0E0F0C] px-3 py-3 border border-[#EDE6D6]/10"
      >
        {bars.map((base, idx) => {
          const barPos = (idx + 0.5) / BAR_COUNT;
          const played = barPos <= progress;
          const activeJitter =
            isPlaying && Math.abs(barPos - progress) < 0.2
              ? 0.72 + ((tickPulse + idx * 3) % 5) * 0.14
              : 1;
          const scaleY = Math.min(1, Math.max(0.18, base * activeJitter));

          return (
            <div
              key={idx}
              className="h-full flex-1 origin-center transition-transform duration-100"
              style={{
                transform: `scaleY(${scaleY})`,
                backgroundColor: played ? '#FFD400' : isPlaying ? '#EDE6D6' : '#58554C',
                opacity: played ? 1 : 0.72,
              }}
            />
          );
        })}
      </div>

      {/* Playback controls */}
      <div className="mt-4 flex items-center gap-2.5">
        <button
          type="button"
          data-testid="voice-play-btn"
          disabled={!audioReady || phase !== 'ready'}
          onClick={() => void togglePlay()}
          className="flex min-h-[48px] flex-1 items-center justify-center gap-2 bg-[#FFD400] px-4 font-display text-base font-extrabold tracking-wide text-[#0E0F0C] transition-transform duration-100 hover:opacity-90 active:scale-[0.98] disabled:opacity-45"
        >
          {isPlaying ? (
            <>
              <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>PAUSE</span>
            </>
          ) : (
            <>
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>{playCount > 0 ? 'PLAY AGAIN' : 'PLAY CLIP'}</span>
            </>
          )}
        </button>

        <button
          type="button"
          aria-label="Restart audio clip"
          disabled={!audioReady || phase !== 'ready'}
          onClick={() => void replayClip()}
          className="flex h-[48px] w-[48px] shrink-0 items-center justify-center border border-[#EDE6D6]/35 bg-[#0E0F0C] text-[#EDE6D6] hover:border-[#FFD400] hover:text-[#FFD400] disabled:opacity-40"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Neutral listening cue OR post-answer transcript */}
      {phase === 'ready' && (
        <p className="mt-3 text-center font-mono text-[11px] text-[#B8B2A3]">
          {audioReady
            ? isPlaying
              ? 'Listen for breath, room tone, and vowel pacing.'
              : 'Tap PLAY CLIP, then call Human or AI.'
            : 'Loading audio clip...'}
        </p>
      )}

      {showStamp && (
        <div className="mt-3 border-t border-[#EDE6D6]/15 pt-2.5 text-left">
          <p className="font-mono text-[10px] tracking-[0.08em] text-[#A49E90]">TRANSCRIPT</p>
          <p className="mt-1 font-mono text-[11.5px] leading-relaxed text-[#EDE6D6]">
            “{clip.transcript}”
          </p>
        </div>
      )}

      {/* UV scan sweep */}
      {phase === 'scanning' && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-[#0E0F0C]/20">
          <div
            className="animate-uv-scan absolute inset-x-0 top-0 h-[5px] bg-[#FFD400]"
            style={{ boxShadow: '0 0 18px 4px rgba(255, 212, 0, 0.8)' }}
          />
        </div>
      )}

      {/* Rubber stamp overlay — color strictly conveys correct (#7CFFCB) vs wrong (#FF3B30) */}
      {showStamp && outcome && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0E0F0C]/55"
        >
          <div
            data-testid="verdict-stamp"
            className="animate-stamp-slam inline-flex items-center gap-2 border-[4px] bg-[#0E0F0C]/92 px-5 py-2 font-display text-2xl font-extrabold tracking-[0.1em]"
            style={{ color: stampAccent, borderColor: stampAccent }}
          >
            {outcome.correct ? (
              <Check className="h-6 w-6 stroke-[3]" aria-hidden="true" />
            ) : (
              <X className="h-6 w-6 stroke-[3]" aria-hidden="true" />
            )}
            <span>{stampText}</span>
          </div>
        </div>
      )}

      {showStamp && (
        <div className="mt-3 flex justify-center">
          <span className="inline-flex items-center gap-1 font-mono text-[10px] tracking-[0.08em] text-[#B8B2A3]">
            <span>{autoAdvancing ? 'NEXT LOADING...' : STRINGS.btnNext}</span>
            {!autoAdvancing && <ArrowRight className="h-3 w-3" aria-hidden="true" />}
          </span>
        </div>
      )}
    </div>
  );
}
