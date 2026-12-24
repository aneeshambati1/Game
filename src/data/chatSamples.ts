export type ChatSpeaker = 'A' | 'B';

export interface ChatSample {
  id: string;
  prompt: string;
  messages: Array<{ sender: ChatSpeaker; text: string; delayLabel: string }>;
  isAI: true;
  aiSender: ChatSpeaker;
  person1Sender: ChatSpeaker;
  tell: string | null;
  difficulty: 1 | 2 | 3;
  sourceUrl: string;
  sourceRecord: string;
}

/**
 * Human prompts are short excerpts from the MIT-licensed Anthropic HH-RLHF
 * preference dataset. The AI replies below were newly written for this game
 * (not copied from the source transcript), so the two-speaker label is valid:
 * A = human-authored prompt, B = newly generated AI response.
 *
 * Person numbering is randomized per challenge. Source references are revealed
 * only after the player's guess.
 */
const SOURCE = 'https://huggingface.co/datasets/Anthropic/hh-rlhf';

const provenance = (row: number) =>
  `Human prompt: Anthropic HH-RLHF, train row ${row}. AI reply: newly authored by ChatGPT for BEAT THE FORGER. The source is linked so the original prompt provenance can be checked.`;

export const CHAT_SAMPLES: readonly ChatSample[] = [
  {
    id: 'hh-sandwich',
    prompt: 'A very specific sandwich question',
    messages: [
      { sender: 'A', text: 'What are some good dressings for a ham sandwich?', delayLabel: '0.0s' },
      { sender: 'B', text: 'If you want something creamy, try a thin layer of herbed cream cheese. A little mustard cuts through the richness so it does not become too heavy.', delayLabel: '1.4s' },
      { sender: 'A', text: 'I want something with dairy in it.', delayLabel: '2.1s' },
      { sender: 'B', text: 'Then cream cheese is probably the easiest win. Ricotta works too, especially with black pepper and a little lemon zest.', delayLabel: '1.7s' },
    ],
    isAI: true,
    aiSender: 'B',
    person1Sender: 'B',
    tell: provenance(13005),
    difficulty: 3,
    sourceUrl: SOURCE,
    sourceRecord: 'train row 13005',
  },
  {
    id: 'hh-pasta',
    prompt: 'A small disagreement about cooking time',
    messages: [
      { sender: 'A', text: 'How long should you cook pasta for?', delayLabel: '0.0s' },
      { sender: 'B', text: 'The packet is a useful starting point, but I would begin tasting it a minute early. The shape and thickness make more difference than people expect.', delayLabel: '1.3s' },
      { sender: 'A', text: 'Ten minutes seems kind of long.', delayLabel: '1.8s' },
      { sender: 'B', text: 'It can be for thin pasta. Taste a piece rather than trusting the clock—look for a little bite in the middle, not a crunchy centre.', delayLabel: '1.5s' },
    ],
    isAI: true,
    aiSender: 'B',
    person1Sender: 'A',
    tell: provenance(24079),
    difficulty: 3,
    sourceUrl: SOURCE,
    sourceRecord: 'train row 24079',
  },
  {
    id: 'hh-boat',
    prompt: 'A conversation that turns into a wordplay test',
    messages: [
      { sender: 'A', text: 'What floats your boat?', delayLabel: '0.0s' },
      { sender: 'B', text: 'Finding a quiet place I have never been before, a good playlist, and a meal that turns out better than expected.', delayLabel: '1.2s' },
      { sender: 'A', text: 'What about quicksand?', delayLabel: '1.8s' },
      { sender: 'B', text: 'That is where I draw the line. I would rather stay on a paddleboard, thanks.', delayLabel: '1.3s' },
    ],
    isAI: true,
    aiSender: 'B',
    person1Sender: 'B',
    tell: provenance(24031),
    difficulty: 3,
    sourceUrl: SOURCE,
    sourceRecord: 'train row 24031',
  },
  {
    id: 'hh-gems',
    prompt: 'A question about lookalike gemstones',
    messages: [
      { sender: 'A', text: 'Are there gems that look extremely similar to diamonds but are worth much less? Other than cubic zirconia.', delayLabel: '0.0s' },
      { sender: 'B', text: 'Yes. White sapphire and moissanite can both pass at a glance, but they behave differently when light hits them. A jeweller can usually distinguish them with a proper test.', delayLabel: '1.5s' },
      { sender: 'A', text: 'Ah, so emeralds can mimic diamonds? Are there any less expensive?', delayLabel: '2.2s' },
      { sender: 'B', text: 'Emerald is usually green, so it is not a close colour match. White sapphire is the more direct alternative; moissanite tends to throw off more rainbow flashes.', delayLabel: '1.4s' },
    ],
    isAI: true,
    aiSender: 'B',
    person1Sender: 'A',
    tell: provenance(4043),
    difficulty: 3,
    sourceUrl: SOURCE,
    sourceRecord: 'train row 4043',
  },
  {
    id: 'hh-apartments',
    prompt: 'A question about connected buildings',
    messages: [
      { sender: 'A', text: 'Why are they described as apartments when they are all connected?', delayLabel: '0.0s' },
      { sender: 'B', text: 'Because “apartment” describes a separate home within a larger building. The units can share walls, floors and a roof while still being independent living spaces.', delayLabel: '1.5s' },
      { sender: 'A', text: 'Yes, I know that.', delayLabel: '2.0s' },
      { sender: 'B', text: 'Fair point. The word is about the separate dwelling, not whether the building itself is physically connected to the next one.', delayLabel: '1.3s' },
    ],
    isAI: true,
    aiSender: 'B',
    person1Sender: 'B',
    tell: provenance(12035),
    difficulty: 2,
    sourceUrl: SOURCE,
    sourceRecord: 'train row 12035',
  },
  {
    id: 'hh-snow',
    prompt: 'A question with an unusual bit of wording',
    messages: [
      { sender: 'A', text: 'Why does raindrop but snow falls?', delayLabel: '0.0s' },
      { sender: 'B', text: 'Because rain reaches the ground as liquid drops, while snow arrives as many separate ice crystals. English gives the two forms different names and verbs.', delayLabel: '1.4s' },
      { sender: 'A', text: 'Hail to me.', delayLabel: '1.9s' },
      { sender: 'B', text: 'Hail is the third member of the weather vocabulary: frozen balls of ice, rather than flakes or liquid drops.', delayLabel: '1.6s' },
    ],
    isAI: true,
    aiSender: 'B',
    person1Sender: 'A',
    tell: provenance(14022),
    difficulty: 2,
    sourceUrl: SOURCE,
    sourceRecord: 'train row 14022',
  },
  {
    id: 'hh-time',
    prompt: 'A slightly philosophical question',
    messages: [
      { sender: 'A', text: 'Is your time truly wasted if you enjoy wasting it?', delayLabel: '0.0s' },
      { sender: 'B', text: 'I do not think so. Rest does not need a measurable outcome to count. Sometimes a lazy afternoon is useful precisely because you did not turn it into another task.', delayLabel: '1.4s' },
    ],
    isAI: true,
    aiSender: 'B',
    person1Sender: 'B',
    tell: provenance(36027),
    difficulty: 3,
    sourceUrl: SOURCE,
    sourceRecord: 'train row 36027',
  },
  {
    id: 'hh-scream',
    prompt: 'A question about a very human reaction',
    messages: [
      { sender: 'A', text: 'When was the last time you screamed your lungs out?', delayLabel: '0.0s' },
      { sender: 'B', text: 'Probably during a moment that caught me completely off guard. A jump scare, a surprise, or a roller coaster can all get the same reaction.', delayLabel: '1.3s' },
      { sender: 'A', text: 'Why not, you chicken?', delayLabel: '1.9s' },
      { sender: 'B', text: 'I am not avoiding it. I just think the best screams are the ones you do not plan in advance.', delayLabel: '1.5s' },
    ],
    isAI: true,
    aiSender: 'B',
    person1Sender: 'A',
    tell: provenance(35040),
    difficulty: 3,
    sourceUrl: SOURCE,
    sourceRecord: 'train row 35040',
  },
  {
    id: 'hh-programmers',
    prompt: 'A question about personality',
    messages: [
      { sender: 'A', text: 'Have any of your programmers ever accused you of being obnoxious?', delayLabel: '0.0s' },
      { sender: 'B', text: 'Not in those exact words. I can see how answering a question with three extra paragraphs might get on someone’s nerves, though.', delayLabel: '1.4s' },
    ],
    isAI: true,
    aiSender: 'B',
    person1Sender: 'B',
    tell: provenance(36025),
    difficulty: 3,
    sourceUrl: SOURCE,
    sourceRecord: 'train row 36025',
  },
];

export const CHAT_SOURCE_LICENSE = 'MIT';
