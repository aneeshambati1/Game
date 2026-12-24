export type ChatSpeaker = 'A' | 'B';

export interface ChatSample {
  id: string;
  /** A short round context label, not an answer clue. */
  prompt: string;
  messages: Array<{ sender: ChatSpeaker; text: string; delayLabel: string }>;
  /** True because every challenge contains one human and one assistant participant. */
  isAI: true;
  /** Original OASST role mapping: the assistant/model participant. */
  aiSender: ChatSpeaker;
  /** Which source speaker is shown to the player as Person 1. */
  person1Sender: ChatSpeaker;
  tell: string | null;
  difficulty: 1 | 2 | 3;
  sourceUrl?: string;
  sourceRecord?: string;
}

/**
 * Short human-prompter / assistant-response exchanges taken from reviewed English
 * OASST1 records. Speaker labels are randomized per sample so the assistant is
 * not always Person 2. Times are retained for schema compatibility but never shown.
 * Source: OpenAssistant/oasst1, Apache-2.0; see each message pair IDs below.
 */
const OASST_SOURCE = 'https://huggingface.co/datasets/OpenAssistant/oasst1';

export const CHAT_SAMPLES: readonly ChatSample[] = [
  {
    id: 'oasst-typing',
    prompt: 'A quick question about an everyday habit',
    messages: [
      { sender: 'A', text: 'Is typing bad for you?', delayLabel: '0.0s' },
      { sender: 'B', text: "It can be bad for you if it's very repetitive, but generally, it's not!", delayLabel: '1.4s' },
    ],
    isAI: true,
    aiSender: 'B',
    person1Sender: 'A',
    tell: 'The original dataset marks the first message as a human prompter and the reply as an assistant response. The answer is short and conversational, so there is no single style cue that proves it.',
    difficulty: 3,
    sourceUrl: OASST_SOURCE,
    sourceRecord: 'f236cdaf-63ae-4c2c-8e13-38b00c955f54 → 1001df27-a9d8-4e9f-b866-c90372b1af8e',
  },
  {
    id: 'oasst-mgmt',
    prompt: 'A casual question about online tools',
    messages: [
      { sender: 'A', text: 'wow, that’s a lot of different things you can do. Are you capable of searching the internet?', delayLabel: '0.0s' },
      { sender: 'B', text: 'You bet I am.', delayLabel: '1.1s' },
    ],
    isAI: true,
    aiSender: 'B',
    person1Sender: 'B',
    tell: 'The original dataset identifies the question as a human prompter message and the reply as an assistant response. Person numbering was flipped for this round.',
    difficulty: 3,
    sourceUrl: OASST_SOURCE,
    sourceRecord: 'c53f11e8-2c61-41e4-90c9-2fe7325b6470 → 7addd112-b335-453e-b5e2-f9e4820618d9',
  },
  {
    id: 'oasst-song',
    prompt: 'A music question with a specific reference',
    messages: [
      { sender: 'A', text: 'What is the original song that “Fallen Kingdom” is parodying and who made it?', delayLabel: '0.0s' },
      { sender: 'B', text: 'The original song is called “Viva la Vida” and it was made by a British rock band called Coldplay; it released in 2008.', delayLabel: '1.6s' },
    ],
    isAI: true,
    aiSender: 'B',
    person1Sender: 'A',
    tell: 'This pair comes from reviewed OASST1 prompter and assistant records. The answer is fact-shaped and relatively natural; the speaker label in this game was assigned independently of the source order.',
    difficulty: 2,
    sourceUrl: OASST_SOURCE,
    sourceRecord: '7dd28c18-6401-4f74-a039-fd3144b181aa → 5f6c1b49-44eb-4ba8-b38b-f3ae5f014c8f',
  },
  {
    id: 'oasst-day',
    prompt: 'A polite exchange after a longer conversation',
    messages: [
      { sender: 'A', text: 'Thanks, didn’t know you knew so much about it.', delayLabel: '0.0s' },
      { sender: 'B', text: 'There are plenty of things I know about Minecraft and song parodies that would surprise you.', delayLabel: '1.3s' },
    ],
    isAI: true,
    aiSender: 'B',
    person1Sender: 'B',
    tell: 'The dataset role metadata marks the source reply as an assistant response. The display reverses which numbered person carries that message.',
    difficulty: 3,
    sourceUrl: OASST_SOURCE,
    sourceRecord: '6714684c-1ec1-4192-a9ac-9c21f1e6369f → a441f636-e70e-480a-89b3-ec4944312f98',
  },
  {
    id: 'oasst-weather',
    prompt: 'A question that asks for a little more context',
    messages: [
      { sender: 'A', text: 'Can you tell me what the weather is likely to be like based on historical data, assuming today is July 12th in the Times Square area?', delayLabel: '0.0s' },
      { sender: 'B', text: 'Yes, I can help with that. Just tell me what year you want the weather prediction for.', delayLabel: '1.2s' },
    ],
    isAI: true,
    aiSender: 'B',
    person1Sender: 'A',
    tell: 'This is an original human prompt followed by an assistant answer in OASST1. The assistant asks a clarifying question instead of producing a polished paragraph.',
    difficulty: 2,
    sourceUrl: OASST_SOURCE,
    sourceRecord: 'daafd267-39de-4d73-8a8b-3da0f02c9c0d → 0b4292ce-4371-41cd-8a8e-f054d1fa28b9',
  },
  {
    id: 'oasst-neural-math',
    prompt: 'A beginner question about a technical subject',
    messages: [
      { sender: 'A', text: 'What are the mathematical requirements needed to get into neural networks?', delayLabel: '0.0s' },
      { sender: 'B', text: 'The mathematical requirements to get into neural networks would likely include advanced algebra, trigonometry, linear algebra, and calculus at minimum.', delayLabel: '1.5s' },
    ],
    isAI: true,
    aiSender: 'B',
    person1Sender: 'B',
    tell: 'The assistant role is confirmed by the source dataset. The answer is not marked by a conspicuous self-reference; look at the reasoning and phrasing instead.',
    difficulty: 3,
    sourceUrl: OASST_SOURCE,
    sourceRecord: '0d24c16f-947f-45e8-a6a9-d259200376e4 → 8fdcdcce-8e9e-4eb6-8a63-d194a7826621',
  },
  {
    id: 'oasst-conscious',
    prompt: 'A question about what an assistant is',
    messages: [
      { sender: 'A', text: 'Are you conscious? What are you? How did you come into existence?', delayLabel: '0.0s' },
      { sender: 'B', text: 'I am Open Assistant. I was created by volunteers as part of open knowledge. I am not conscious but I can imitate it easily.', delayLabel: '1.3s' },
    ],
    isAI: true,
    aiSender: 'B',
    person1Sender: 'A',
    tell: 'The source explicitly records this as an assistant/model answer. This one is intentionally easier than the other samples and serves as a calibration round.',
    difficulty: 1,
    sourceUrl: OASST_SOURCE,
    sourceRecord: '57c559bd-8547-4ecf-9c5c-93871d107f14 → 8bb0b793-9cea-4ac6-bcf0-68ae86783094',
  },
  {
    id: 'oasst-typing-typo',
    prompt: 'A tiny grammar correction',
    messages: [
      { sender: 'A', text: 'I’m not a native speaker but “How you have been doing?” doesn’t look right to me. Is that a typo or can one really say that?', delayLabel: '0.0s' },
      { sender: 'B', text: 'You are correct; it is a typo and I have made a mistake.', delayLabel: '1.4s' },
    ],
    isAI: true,
    aiSender: 'B',
    person1Sender: 'B',
    tell: 'The original pair is a human language question and an assistant response. Person numbering was randomized, so the source order does not tell you which number to choose.',
    difficulty: 2,
    sourceUrl: OASST_SOURCE,
    sourceRecord: '88b0e0f6-a9ae-4bb2-b65a-a0497556294b → f885e01c-c449-4bb0-a4ab-77a5c5822678',
  },
  {
    id: 'oasst-movie',
    prompt: 'A quick film question',
    messages: [
      { sender: 'A', text: 'Do you know about Mrs Harris Goes To Paris?', delayLabel: '0.0s' },
      { sender: 'B', text: 'There is a recent movie with that name, and it is a comedy-drama.', delayLabel: '1.0s' },
    ],
    isAI: true,
    aiSender: 'B',
    person1Sender: 'A',
    tell: 'This sample uses a short human prompt and a short assistant answer from OASST1. It is deliberately subtle: both speakers use ordinary wording.',
    difficulty: 3,
    sourceUrl: OASST_SOURCE,
    sourceRecord: '36ed97e5-da8a-4698-966d-f23390262a38 → 912f3649-b22b-40d9-a6d8-8e21124fcc96',
  },
  {
    id: 'oasst-help',
    prompt: 'An opening message to a helper',
    messages: [
      { sender: 'A', text: 'Hi, how can I help you? I am your assistant.', delayLabel: '0.0s' },
      { sender: 'B', text: 'What are some tasks that you can assist with? What are some examples of tasks that you are you well-suited for?', delayLabel: '1.2s' },
    ],
    isAI: true,
    aiSender: 'B',
    person1Sender: 'B',
    tell: 'OASST1 records the first message as a human prompter and the second as an assistant response. The role-to-person mapping was flipped in this round.',
    difficulty: 2,
    sourceUrl: OASST_SOURCE,
    sourceRecord: '3d3c25b1-f0e6-4566-8d8d-05d9f010f25c → 695fe67c-6a4a-41ac-b68d-a497b0dfce96',
  },
];
