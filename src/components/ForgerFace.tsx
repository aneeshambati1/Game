export type FaceMood =
  | 'waiting'
  | 'lowTime'
  | 'right'
  | 'wrong'
  | 'streakRight'
  | 'streakWrong';

interface ForgerFaceProps {
  mood: FaceMood;
  size?: number;
}

/**
 * Original geometric SVG Forger character face with 6 distinct reactive states.
 * Animated strictly with transform and opacity (no emoji, zero gradients).
 */
export function ForgerFace({ mood, size = 38 }: ForgerFaceProps) {
  const isRattled = mood === 'streakRight' || mood === 'lowTime';
  const isSmug = mood === 'wrong' || mood === 'streakWrong';

  const frameBorder =
    mood === 'right' || mood === 'streakRight'
      ? '#7CFFCB'
      : mood === 'wrong' || mood === 'streakWrong'
        ? '#FF3B30'
        : mood === 'lowTime'
          ? '#FFD400'
          : '#EDE6D6';

  return (
    <div
      data-testid="forger-face"
      data-mood={mood}
      aria-label={`Forger reaction: ${mood}`}
      style={{
        width: size,
        height: size,
        borderColor: frameBorder,
      }}
      className="relative flex shrink-0 items-center justify-center overflow-hidden border-2 bg-[#161813]"
    >
      <svg
        viewBox="0 0 48 48"
        width={size - 4}
        height={size - 4}
        aria-hidden="true"
        className={`transition-transform duration-150 ${
          mood === 'streakRight'
            ? 'translate-y-[1px]'
            : mood === 'streakWrong'
              ? '-rotate-3'
              : ''
        }`}
      >
        {/* Collar / silhouette */}
        <path d="M8 48 C10 38, 17 34, 24 34 C31 34, 38 38, 40 48 Z" fill="#2A2D24" />
        {/* Head */}
        <rect x="13" y="9" width="22" height="26" rx="10" fill="#EDE6D6" />
        {/* Hair / brim */}
        <path d="M12 19 C12 9, 20 6, 28 7 C34 8, 36 13, 36 19 C33 14, 17 14, 12 19 Z" fill="#0E0F0C" />

        {/* Eyebrows */}
        {mood === 'waiting' && (
          <>
            <line x1="17" y1="19" x2="22" y2="19" stroke="#0E0F0C" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="26" y1="19" x2="31" y2="19" stroke="#0E0F0C" strokeWidth="1.8" strokeLinecap="round" />
          </>
        )}
        {mood === 'lowTime' && (
          <>
            <line x1="17" y1="18.5" x2="22" y2="17" stroke="#0E0F0C" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="26" y1="17" x2="31" y2="18.5" stroke="#0E0F0C" strokeWidth="1.8" strokeLinecap="round" />
          </>
        )}
        {mood === 'right' && (
          <>
            <line x1="17" y1="17.5" x2="22" y2="16.5" stroke="#0E0F0C" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="26" y1="16.5" x2="31" y2="17.5" stroke="#0E0F0C" strokeWidth="1.8" strokeLinecap="round" />
          </>
        )}
        {mood === 'wrong' && (
          <>
            <line x1="17" y1="19.5" x2="22" y2="18.5" stroke="#0E0F0C" strokeWidth="1.9" strokeLinecap="round" />
            <line x1="26" y1="16.5" x2="31" y2="18" stroke="#0E0F0C" strokeWidth="1.9" strokeLinecap="round" />
          </>
        )}
        {mood === 'streakRight' && (
          <>
            <line x1="17" y1="16.5" x2="22" y2="19" stroke="#0E0F0C" strokeWidth="2" strokeLinecap="round" />
            <line x1="26" y1="19" x2="31" y2="16.5" stroke="#0E0F0C" strokeWidth="2" strokeLinecap="round" />
          </>
        )}
        {mood === 'streakWrong' && (
          <>
            <line x1="17" y1="18" x2="22" y2="19" stroke="#0E0F0C" strokeWidth="2" strokeLinecap="round" />
            <line x1="26" y1="16" x2="31" y2="17.5" stroke="#0E0F0C" strokeWidth="2" strokeLinecap="round" />
          </>
        )}

        {/* Eyes */}
        {mood === 'streakWrong' ? (
          <>
            {/* Sly wink */}
            <path d="M17.5 23 L21.5 23" stroke="#0E0F0C" strokeWidth="2" strokeLinecap="round" />
            <circle cx="28.5" cy="23" r="2.1" fill="#0E0F0C" />
          </>
        ) : (
          <g className={mood === 'waiting' ? 'animate-face-blink' : ''}>
            <circle cx="19.5" cy="23" r={mood === 'lowTime' || mood === 'right' ? 2.4 : 1.9} fill="#0E0F0C" />
            <circle cx="28.5" cy="23" r={mood === 'lowTime' || mood === 'right' ? 2.4 : 1.9} fill="#0E0F0C" />
          </g>
        )}

        {/* Mouth */}
        {mood === 'waiting' && (
          <line x1="20" y1="29.5" x2="28" y2="29.5" stroke="#0E0F0C" strokeWidth="1.8" strokeLinecap="round" />
        )}
        {mood === 'lowTime' && (
          <ellipse cx="24" cy="30" rx="2.6" ry="2.2" fill="#0E0F0C" />
        )}
        {mood === 'right' && (
          <path d="M19.5 29 Q24 31.8 28.5 29.2" fill="none" stroke="#0E0F0C" strokeWidth="1.9" strokeLinecap="round" />
        )}
        {mood === 'wrong' && (
          <path d="M19.5 30 Q25 32.5 29.5 27.8" fill="none" stroke="#0E0F0C" strokeWidth="2" strokeLinecap="round" />
        )}
        {mood === 'streakRight' && (
          <path d="M19 31 Q24 27.8 29 31" fill="none" stroke="#0E0F0C" strokeWidth="2" strokeLinecap="round" />
        )}
        {mood === 'streakWrong' && (
          <path d="M18.5 28.5 Q24 34 29.5 28.5 Z" fill="#0E0F0C" />
        )}

        {/* Sweat drop(s) for tension or 3+ player streak */}
        {isRattled && (
          <path
            d="M36 16 C37.8 18.6, 38.2 21, 36 21 C33.8 21, 34.2 18.6, 36 16 Z"
            fill="#FFD400"
          />
        )}
        {mood === 'streakRight' && (
          <path
            d="M11 19 C12.4 21, 12.6 22.8, 11 22.8 C9.4 22.8, 9.6 21, 11 19 Z"
            fill="#FFD400"
          />
        )}

        {/* Tiny smirk spark accent removed — keep clean ink look */}
        {isSmug && (
          <circle cx="32.5" cy="27" r="0.9" fill="#0E0F0C" opacity="0.35" />
        )}
      </svg>
    </div>
  );
}
