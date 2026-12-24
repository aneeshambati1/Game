async function requireAI() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const error = new Error('GEMINI_API_KEY is not configured on the server.');
    (error as Error & { statusCode?: number }).statusCode = 503;
    throw error;
  }
  // Load the provider SDK only for AI-generated rounds. The real Wikipedia route
  // remains independent of this package and works without a Gemini credential.
  const { GoogleGenAI } = await import('@google/genai');
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export interface WikiSummary {
  title: string;
  subtitle: string;
  extract: string;
  isAI: boolean;
  sourceUrl: string | null;
  tell: string | null;
  highlightPhrase: string | null;
  origin: 'wikipedia-live' | 'gemini-live';
}

export interface ChatChallenge {
  prompt: string;
  messages: Array<{ sender: 'A' | 'B'; text: string; delayLabel: string }>;
  isAI: boolean;
  tell: string | null;
  origin: 'gemini-live';
}

function isGoodWikiArticle(data: Record<string, unknown>): boolean {
  const title = typeof data.title === 'string' ? data.title : '';
  const extract = typeof data.extract === 'string' ? data.extract : '';
  if (data.type === 'disambiguation') return false;
  if (title.length < 3 || title.length > 60) return false;
  if (extract.length < 110 || extract.length > 480) return false;
  return !/\b(war|massacre|holocaust|nazi|genocide|murder|terrorist|election|politician|killed|died of|bombing)\b/i.test(extract);
}

export async function fetchRealWikipediaSummary(): Promise<WikiSummary> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const response = await fetch('https://en.wikipedia.org/api/rest_v1/page/random/summary', {
        redirect: 'follow',
        headers: { 'User-Agent': 'BeatTheForger/1.0 (https://en.wikipedia.org/api/rest_v1/)' },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) {
        lastError = new Error('Wikipedia returned HTTP ' + response.status);
        continue;
      }
      const data = await response.json() as Record<string, unknown>;
      if (!isGoodWikiArticle(data)) continue;
      const urls = data.content_urls as { desktop?: { page?: string } } | undefined;
      const rawExtract = String(data.extract).trim();
      const shortExtract = rawExtract.length > 320
        ? rawExtract.slice(0, rawExtract.lastIndexOf('.', 320) + 1) || rawExtract.slice(0, 320)
        : rawExtract;
      return {
        title: String(data.title),
        subtitle: typeof data.description === 'string' ? data.description : 'Encyclopedia article',
        extract: shortExtract,
        isAI: false,
        sourceUrl: urls?.desktop?.page ?? null,
        tell: null,
        highlightPhrase: null,
        origin: 'wikipedia-live',
      };
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Failed to fetch a suitable Wikipedia summary.');
}

export async function generateFakeWikiSummary(): Promise<WikiSummary> {
  const client = await requireAI();
  const topics = [
    'a minor coastal bird or insect species',
    'a forgotten 19th-century kitchen utensil or hand tool',
    'a tiny European village known for one odd craft',
    'a peculiar atmospheric or weather phenomenon',
    'a short-lived board game or parlor sport from the 1920s',
    'a regional bread, cheese, or fermented condiment',
    'an obscure botanical grass or freshwater moss',
    'a historical measuring unit used by weavers or carpenters',
  ];
  const topic = topics[Math.floor(Math.random() * topics.length)];
  const interaction = await client.interactions.create({
    model: 'gemini-helium',
    system_instruction:
      'You write completely invented, dry, deadpan Wikipedia-style lead paragraphs for a guessing game. Use completely fictional proper nouns, places, and dates. Never mention real living people, real wars, disasters, medicine, or news. Sound indistinguishable from a real short Wikipedia stub, but plant exactly ONE subtle factual tell or weirdly neat symmetry.',
    input: 'Write one invented Wikipedia-style article summary about ' + topic +
      '. Keep extract to 2-3 crisp sentences (200-310 characters). Return JSON strictly matching the schema.',
    store: false,
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          subtitle: { type: 'string' },
          extract: { type: 'string' },
          tell: { type: 'string' },
          highlightPhrase: { type: 'string' },
        },
        required: ['title', 'subtitle', 'extract', 'tell', 'highlightPhrase'],
      },
    },
  });
  const output = interaction.output_text?.trim();
  if (!output) throw new Error('Gemini returned an empty response for wiki challenge.');
  const parsed = JSON.parse(output) as Omit<WikiSummary, 'isAI' | 'sourceUrl' | 'origin'>;
  if (
    parsed.title.length < 3 || parsed.title.length > 60 ||
    parsed.extract.length < 200 || parsed.extract.length > 480 ||
    !parsed.tell || !parsed.highlightPhrase || !parsed.extract.includes(parsed.highlightPhrase)
  ) {
    throw new Error('Gemini returned a wiki challenge that failed validation.');
  }
  return {
    title: parsed.title,
    subtitle: parsed.subtitle,
    extract: parsed.extract,
    isAI: true,
    sourceUrl: null,
    tell: parsed.tell,
    highlightPhrase: parsed.highlightPhrase,
    origin: 'gemini-live',
  };
}

export async function generateAIChatTranscript(): Promise<ChatChallenge> {
  const client = await requireAI();
  const prompts = [
    'what is the weirdest thing in your fridge right now?',
    'quick: explain why your phone charger is always missing',
    'what song gets stuck in your head at 2 am?',
    'what tiny habit ruins your whole morning?',
    'would you rather lose all keys or forget your Wi-Fi password?',
    'be honest, did you actually read the terms or click agree?',
  ];
  const prompt = prompts[Math.floor(Math.random() * prompts.length)];
  const interaction = await client.interactions.create({
    model: 'gemini-helium',
    system_instruction:
      'You are writing a 2-message reply from a contestant in a Human-or-Not Turing test chat game. Sound casually human, with short texting rhythm and one subtle AI tell. No profanity, personal attacks, sexual content, politics, medicine, or personally identifying content.',
    input: 'Write Person B realistic short chat messages responding to Person A asking: "' + prompt +
      '". Produce exactly 3 total messages. Return JSON strictly matching the schema.',
    store: false,
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          messages: {
            type: 'array',
            minItems: 2,
            maxItems: 4,
            items: {
              type: 'object',
              properties: {
                sender: { type: 'string', enum: ['A', 'B'] },
                text: { type: 'string' },
                delayLabel: { type: 'string' },
              },
              required: ['sender', 'text', 'delayLabel'],
            },
          },
          tell: { type: 'string' },
        },
        required: ['messages', 'tell'],
      },
    },
  });
  const output = interaction.output_text?.trim();
  if (!output) throw new Error('Gemini returned an empty response for chat challenge.');
  const parsed = JSON.parse(output) as {
    messages: Array<{ sender: string; text: string; delayLabel: string }>;
    tell: string;
  };
  const messages = parsed.messages.slice(0, 4).map((message) => ({
    sender: message.sender === 'A' ? 'A' as const : 'B' as const,
    text: String(message.text).trim().slice(0, 180),
    delayLabel: String(message.delayLabel || '1.2s').slice(0, 16),
  }));
  if (messages.length < 2 || !messages.some((message) => message.sender === 'B') ||
      messages.some((message) => !message.text)) {
    throw new Error('Gemini returned a chat challenge that failed validation.');
  }
  return { prompt, messages, isAI: true, tell: String(parsed.tell).slice(0, 240), origin: 'gemini-live' };
}
