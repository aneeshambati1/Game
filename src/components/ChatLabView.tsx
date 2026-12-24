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
      <div className="border-b border-[#2A2D24] bg-[#0E0F0C] px-3.5 py-3 text-center">
        <div className="flex items-center justify-center gap-2 font-display text-base font-extrabold tracking-[0.08em] text-[#FFD400]">
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
          GUESS WHICH PERSON IS AI?
        </div>
        <p className="mt-1 font-mono text-[10px] tracking-wide text-[#A49E90]">
          ONE IS HUMAN. ONE IS AI. TRUST YOUR READ.
        </p>
      </div>

      <div className="flex flex-col gap-3 p-3.5 sm:p-4">
        <div className="flex items-center justify-between border-b border-[#2A2D24] pb-2 font-mono text-[9px] tracking-[0.12em] text-[#8A8578]">
          <span>PRIVATE CONVERSATION</span>
          <span>ROLE LABELS HIDDEN</span>
        </div>
        {chat.messages.map((msg, idx) => {
          const personNumber = msg.sender === chat.person1Sender ? 1 : 2;
          const fromLeft = idx % 2 === 0;
          return (
            <div
              key={idx}
              className={`flex flex-col ${fromLeft ? 'items-start' : 'items-end'}`}
            >
              <div className="mb-1 flex items-center gap-1.5 font-mono text-[9px] tracking-[0.08em] text-[#9B9588]">
                <span>PERSON {personNumber}</span>
              </div>
              <div className="max-w-[91%] border border-[#5A574D] bg-[#20231D] px-3 py-2.5 font-mono text-[12px] leading-[1.55] text-[#EDE6D6]">
                {msg.text}
              </div>
            </div>
          );
        })}
        <p className="pt-1 text-center font-mono text-[9px] tracking-wide text-[#777366]">
          No typing-speed clues. Judge the words and context.
        </p>
      </div>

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
              {chat.aiSender === chat.person1Sender ? 'PERSON 1 = AI' : 'PERSON 2 = AI'}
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
