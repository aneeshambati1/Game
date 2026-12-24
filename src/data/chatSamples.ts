export interface ChatSample {
  id: string;
  prompt: string;
  messages: Array<{ sender: 'A' | 'B'; text: string; delayLabel: string }>;
  isAI: boolean;
  tell: string | null;
  difficulty: 1 | 2 | 3;
}

/**
 * Curated casual "Human or Not" style mini-transcripts.
 * Used alongside live Gemini-generated AI transcripts from /api/challenge/chat.
 */
export const CHAT_SAMPLES: readonly ChatSample[] = [
  {
    id: 'ch-h1',
    prompt: 'what is the weirdest thing in your fridge right now?',
    messages: [
      { sender: 'A', text: 'what is the weirdest thing in your fridge right now?', delayLabel: '0.0s' },
      { sender: 'B', text: 'half a lemon from literally november', delayLabel: '3.4s' },
      { sender: 'B', text: 'and one mystery jar i refuse to open', delayLabel: '1.9s' },
    ],
    isAI: false,
    tell: null,
    difficulty: 1,
  },
  {
    id: 'ch-h2',
    prompt: 'quick: explain why your phone charger is always missing',
    messages: [
      { sender: 'A', text: 'quick: explain why your phone charger is always missing', delayLabel: '0.0s' },
      { sender: 'B', text: 'my brother takes it then lies to my face', delayLabel: '2.7s' },
      { sender: 'A', text: 'classic', delayLabel: '1.1s' },
      { sender: 'B', text: 'i literally bought a neon pink one so he cant hide it', delayLabel: '4.1s' },
    ],
    isAI: false,
    tell: null,
    difficulty: 2,
  },
  {
    id: 'ch-h3',
    prompt: 'what tiny habit ruins your whole morning?',
    messages: [
      { sender: 'A', text: 'what tiny habit ruins your whole morning?', delayLabel: '0.0s' },
      { sender: 'B', text: 'checking one notification before standing up', delayLabel: '2.2s' },
      { sender: 'B', text: 'boom 40 min gone', delayLabel: '1.5s' },
    ],
    isAI: false,
    tell: null,
    difficulty: 2,
  },
  {
    id: 'ch-h4',
    prompt: 'be honest, did you actually read the terms or click agree?',
    messages: [
      { sender: 'A', text: 'be honest, did you actually read the terms or click agree?', delayLabel: '0.0s' },
      { sender: 'B', text: 'scrolled fast so it felt responsible', delayLabel: '3.8s' },
      { sender: 'B', text: 'prob signed over my dog', delayLabel: '2.0s' },
    ],
    isAI: false,
    tell: null,
    difficulty: 1,
  },
  {
    id: 'ch-h5',
    prompt: 'what song gets stuck in your head at 2 am?',
    messages: [
      { sender: 'A', text: 'what song gets stuck in your head at 2 am?', delayLabel: '0.0s' },
      { sender: 'B', text: 'not even a good song. a bank commercial jingle', delayLabel: '4.2s' },
      { sender: 'A', text: 'nooo', delayLabel: '1.3s' },
      { sender: 'B', text: 'just the same 4 notes on repeat', delayLabel: '2.5s' },
    ],
    isAI: false,
    tell: null,
    difficulty: 3,
  },
  {
    id: 'ch-h6',
    prompt: 'would you rather lose all keys or forget your Wi-Fi password?',
    messages: [
      { sender: 'A', text: 'would you rather lose all keys or forget your Wi-Fi password?', delayLabel: '0.0s' },
      { sender: 'B', text: 'wifi pw is taped under the router anyway lol', delayLabel: '2.9s' },
      { sender: 'B', text: 'keys cost like 80 bucks to copy', delayLabel: '2.4s' },
    ],
    isAI: false,
    tell: null,
    difficulty: 3,
  },
  {
    id: 'ch-a1',
    prompt: 'what is the weirdest thing in your fridge right now?',
    messages: [
      { sender: 'A', text: 'what is the weirdest thing in your fridge right now?', delayLabel: '0.0s' },
      { sender: 'B', text: 'probably three half-empty hot sauce bottles and a slightly ambitious cucumber', delayLabel: '0.9s' },
      { sender: 'B', text: 'what about yours?', delayLabel: '0.6s' },
    ],
    isAI: true,
    tell: '"Slightly ambitious cucumber" plus instantly bouncing the question back is classic LLM wit.',
    difficulty: 2,
  },
  {
    id: 'ch-a2',
    prompt: 'quick: explain why your phone charger is always missing',
    messages: [
      { sender: 'A', text: 'quick: explain why your phone charger is always missing', delayLabel: '0.0s' },
      { sender: 'B', text: 'it definitely entered a tiny portal behind the nightstand', delayLabel: '0.8s' },
      { sender: 'A', text: 'seriously though', delayLabel: '1.4s' },
      { sender: 'B', text: 'honestly it migrates between rooms like a housecat', delayLabel: '0.9s' },
    ],
    isAI: true,
    tell: 'Two overly polished simile jokes in a row under 1 second each.',
    difficulty: 1,
  },
  {
    id: 'ch-a3',
    prompt: 'what tiny habit ruins your whole morning?',
    messages: [
      { sender: 'A', text: 'what tiny habit ruins your whole morning?', delayLabel: '0.0s' },
      { sender: 'B', text: 'hitting snooze once thinking it buys peace, then losing all momentum', delayLabel: '1.1s' },
      { sender: 'B', text: 'do you do that too or are you actually disciplined?', delayLabel: '0.8s' },
    ],
    isAI: true,
    tell: 'Clean balanced rhythm ("thinking X, then Y") plus flattering follow-up question.',
    difficulty: 2,
  },
  {
    id: 'ch-a4',
    prompt: 'be honest, did you actually read the terms or click agree?',
    messages: [
      { sender: 'A', text: 'be honest, did you actually read the terms or click agree?', delayLabel: '0.0s' },
      { sender: 'B', text: 'straight to agree—life is too short for font size 7 legalese', delayLabel: '0.7s' },
      { sender: 'B', text: 'hopefully there is no clause about lending out my weekends', delayLabel: '0.8s' },
    ],
    isAI: true,
    tell: 'Em-dash + neatly structured pun ("lending out my weekends").',
    difficulty: 1,
  },
];
