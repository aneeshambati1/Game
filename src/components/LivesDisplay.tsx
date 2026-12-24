import { STRINGS } from '../data/strings';
import { GAME_CONFIG } from '../game/rules';

interface LivesDisplayProps {
  lives: number;
}

export function LivesDisplay({ lives }: LivesDisplayProps) {
  return (
    <div
      className="flex items-center gap-1.5"
      role="status"
      aria-label={`${STRINGS.livesLabel}: ${lives} of ${GAME_CONFIG.maxLives}`}
    >
      {Array.from({ length: GAME_CONFIG.maxLives }, (_, i) => {
        const active = i < lives;
        return (
          <svg
            key={i}
            viewBox="0 0 24 24"
            className="h-5 w-5 shrink-0"
            aria-hidden="true"
            data-testid={`life-pip-${i}`}
            data-active={active ? 'true' : 'false'}
          >
            {active ? (
              <>
                <circle
                  cx="12"
                  cy="12"
                  r="8.5"
                  fill="#EDE6D6"
                  stroke="#0E0F0C"
                  strokeWidth="1.5"
                />
                <circle
                  cx="12"
                  cy="12"
                  r="4.5"
                  fill="none"
                  stroke="#0E0F0C"
                  strokeWidth="1.5"
                  strokeOpacity="0.65"
                />
                <circle cx="12" cy="12" r="1.6" fill="#0E0F0C" />
              </>
            ) : (
              <>
                <circle
                  cx="12"
                  cy="12"
                  r="8.5"
                  fill="none"
                  stroke="#5C5F54"
                  strokeWidth="1.5"
                  strokeDasharray="3 2.5"
                />
                <path
                  d="M8.5 8.5L15.5 15.5M15.5 8.5L8.5 15.5"
                  stroke="#5C5F54"
                  strokeWidth="1.75"
                  strokeLinecap="square"
                />
              </>
            )}
          </svg>
        );
      })}
    </div>
  );
}
