import { RotateCcw } from 'lucide-react';
import { STRINGS } from '../data/strings';

interface VaultEmptyViewProps {
  score: number;
  best: number;
  onRestart: () => void;
}

export function VaultEmptyView({ score, best, onRestart }: VaultEmptyViewProps) {
  return (
    <main
      className="desk-grain flex min-h-dvh w-full flex-col items-center justify-center px-5 py-8 text-center"
      data-testid="vault-empty"
    >
      <div className="w-full max-w-[380px]">
        <p className="font-mono text-xs tracking-[0.14em] text-[#B8B2A3]">
          {STRINGS.appTitle}
        </p>
        <h1 className="mt-2 font-display text-4xl font-extrabold leading-none tracking-tight text-[#EDE6D6]">
          {STRINGS.vaultEmptyTitle}
        </h1>
        <p className="mt-3 font-mono text-sm leading-relaxed text-[#C7C1B2]">
          {STRINGS.vaultEmptyNote}
        </p>

        <div className="mt-6 flex items-center justify-center gap-10 border-y border-[#2A2D24] py-4">
          <div>
            <p className="font-mono text-[11px] tracking-[0.1em] text-[#A49E90]">
              {STRINGS.caseFileScoreLabel}
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold text-[#FFD400] tabular-nums">
              {score}
            </p>
          </div>
          <div>
            <p className="font-mono text-[11px] tracking-[0.1em] text-[#A49E90]">
              {STRINGS.caseFileBestLabel}
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold text-[#EDE6D6] tabular-nums">
              {best}
            </p>
          </div>
        </div>

        <button
          type="button"
          data-start="true"
          onClick={onRestart}
          className="mt-6 flex min-h-[56px] w-full items-center justify-center gap-2.5 bg-[#FFD400] px-6 font-display text-2xl font-extrabold tracking-wide text-[#0E0F0C] transition-transform duration-150 hover:bg-[#ffe042] active:scale-[0.98]"
        >
          <RotateCcw className="h-5 w-5 stroke-[2.75]" aria-hidden="true" />
          <span>{STRINGS.btnReplay}</span>
        </button>
      </div>
    </main>
  );
}
