import { Check, MessageSquare, X } from 'lucide-react';
import type { ChatRound, RoundOutcome } from '../game/arenaTypes';
import type { RoundPhase } from '../game/rules';

interface ChatLabViewProps {
  round: ChatRound;
  phase: RoundPhase;
  outcome: RoundOutcome | null;
  autoAdvancing?: boolean;
  onAdvance: () => void;
}

export function ChatLabView({ round, phase, outcome, autoAdvancing = false, onAdvance }: ChatLabViewProps) {
  const { chat } = round;

  return (
    <div
      data-testid="chat-lab-card"
      onClick={() => {
        if (phase === 'stamped') onAdvance();
      }}
      className={`relative w-full max-w-[400px] overflow-hidden border-2 border-[#EDE6D6] bg-[#141612] shadow-[0_18px_40px_rgba(0,0,0,0.68)] ${
        phase === 'stamped' ? 'cursor-pointer animate-desk-shake' : ''
      }`}
    >
      {/* Header bar */}
      <div className="flex items-center justify-between border-b border-[#2A2D24] bg-[#0E0F0C] px-3.5 py-2 font-mono text-[10px] tracking-[0.08em] text-[#A49E90]">
        <span className="flex items-center gap-1.5 font-semibold text-[#EDE6D6]">
          <MessageSquare className="h-3.5 w-3.5 text-[#FFD400]" aria-hidden="true" />
          <span>WHO IS PERSON B?</span>
        </span>
        <span>REPLY TIMES SHOWN</span>
      </div>

      {/* Chat transcript */}
      <div className="flex flex-col gap-2.5 p-3.5 sm:p-4">
        {chat.messages.map((msg, idx) => {
          const isB = msg.sender === 'B';
          return (
            <div
              key={idx}
              className={`flex flex-col ${isB ? 'items-start' : 'items-end'}`}
            >
              <div className="mb-0.5 flex items-center gap-1.5 font-mono text-[9px] tracking-[0.08em] text-[#8A8578]">
                <span>{isB ? 'PERSON B' : 'PERSON A'}</span>
                <span className="tabular-nums">+{msg.delayLabel}</span>
              </div>
              <div
                className={`max-w-[88%] px-3 py-2 font-mono text-xs leading-snug ${
                  isB
                    ? 'border border-[#FFD400]/55 bg-[#1E2119] text-[#EDE6D6]'
                    : 'bg-[#2A2D24] text-[#D7D1C2]'
                }`}
              >
                {msg.text}
              </div>
            </div>
          );
        })}
      </div>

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
              {chat.isAI ? 'BOT REPLY' : 'HUMAN'}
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
  );
}
