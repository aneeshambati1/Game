import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { GoogleGenAI } from '@google/genai';

const PORT = 3000;
const HOST = '0.0.0.0';
const WIKI_USER_AGENT = 'BeatTheForger/1.0 (https://en.wikipedia.org/api/rest_v1/)';

const apiKey = process.env.GEMINI_API_KEY;
const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

interface WikiSummary {
  title: string;
  subtitle: string;
  extract: string;
  isAI: boolean;
  sourceUrl: string | null;
  tell: string | null;
  highlightPhrase: string | null;
  origin: 'wikipedia-live' | 'gemini-live';
}

interface ChatChallenge {
  prompt: string;
  messages: Array<{ sender: 'A' | 'B'; text: string; delayLabel: string }>;
  isAI: boolean;
  tell: string | null;
  origin: 'gemini-live';
}

function isGoodWikiArticle(data: Record<string, unknown>): boolean {
  const title = typeof data.title === 'string' ? data.title : '';
  const extract = typeof data.extract === 'string' ? data.extract : '';
  const type = typeof data.type === 'string' ? data.type : '';
  if (type === 'disambiguation') return false;
  if (title.length < 3 || title.length > 60) return false;
  if (extract.length < 110 || extract.length > 480) return false;
  if (/\b(war|massacre|holocaust|nazi|genocide|murder|terrorist|election|politician|killed|died of|bombing)\b/i.test(extract)) {
    return false;
  }
  return true;
}

async function fetchRealWikipediaSummary(): Promise<WikiSummary> {
  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch('https://en.wikipedia.org/api/rest_v1/page/random/summary', {
        redirect: 'follow',
        headers: { 'User-Agent': WIKI_USER_AGENT },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        lastErr = new Error(`Wikipedia returned HTTP ${res.status}`);
        continue;
      }
      const data = (await res.json()) as Record<string, unknown>;
      if (!isGoodWikiArticle(data)) continue;

      const contentUrls = data.content_urls as { desktop?: { page?: string } } | undefined;
      const rawExtract = String(data.extract).trim();
      const shortExtract =
        rawExtract.length > 320 ? rawExtract.slice(0, rawExtract.lastIndexOf('.', 320) + 1) || rawExtract.slice(0, 320) : rawExtract;

      return {
        title: String(data.title),
        subtitle: typeof data.description === 'string' ? data.description : 'Encyclopedia article',
        extract: shortExtract,
        isAI: false,
        sourceUrl: contentUrls?.desktop?.page ?? null,
        tell: null,
        highlightPhrase: null,
        origin: 'wikipedia-live',
      };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Failed to fetch a suitable Wikipedia summary');
}

async function generateFakeWikiSummary(): Promise<WikiSummary> {
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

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

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction:
      'You write completely invented, dry, deadpan Wikipedia-style lead paragraphs for a guessing game. Use completely fictional proper nouns, places, and dates. Never mention real living people, real wars, disasters, medicine, or news. Sound indistinguishable from a real short Wikipedia stub, but plant exactly ONE subtle factual tell or weirdly neat symmetry.',
    input: `Write one invented Wikipedia-style article summary about ${topic}. Keep extract to 2-3 crisp sentences (200-310 characters). Return JSON strictly matching the schema.`,
    store: false,
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short plausible article title.' },
          subtitle: { type: 'string', description: '2-5 word Wikipedia short description.' },
          extract: { type: 'string', description: '2-3 sentence neutral encyclopedic lead.' },
          tell: { type: 'string', description: 'One concise sentence explaining what gives it away as invented.' },
          highlightPhrase: { type: 'string', description: 'Exact short substring from extract that acts as the subtle tell.' },
        },
        required: ['title', 'subtitle', 'extract', 'tell', 'highlightPhrase'],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Gemini returned an empty response for wiki challenge.');
  }
  const parsed = JSON.parse(text) as {
    title: string;
    subtitle: string;
    extract: string;
    tell: string;
    highlightPhrase: string;
  };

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

async function generateAIChatTranscript(): Promise<ChatChallenge> {
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const prompts = [
    'what is the weirdest thing in your fridge right now?',
    'quick: explain why your phone charger is always missing',
    'what song gets stuck in your head at 2 am?',
    'what tiny habit ruins your whole morning?',
    'would you rather lose all keys or forget your Wi-Fi password?',
    'be honest, did you actually read the terms or click agree?',
  ];
  const prompt = prompts[Math.floor(Math.random() * prompts.length)];

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction:
      'You are writing a 2-message reply from a contestant in a "Human or Not" Turing test chat game. Sound casually human (lowercase, short texting rhythm, maybe a mild quirk or imperfect flow), NOT like a corporate assistant. Still keep one subtle AI tell (slightly too balanced phrasing, unusually neat metaphor, or politely hedged twist). No profanity, no personal attacks.',
    input: `Write Person B's realistic short chat exchange responding to Person A asking: "${prompt}". Produce exactly 3 total messages: A asks the question, B replies twice or A follows up and B answers. Return JSON strictly matching the schema.`,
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
            items: {
              type: 'object',
              properties: {
                sender: { type: 'string', description: 'A or B' },
                text: { type: 'string', description: 'Short casual message under 95 chars' },
                delayLabel: { type: 'string', description: 'Short realistic timestamp like 0.8s, 2.1s, 4.3s' },
              },
              required: ['sender', 'text', 'delayLabel'],
            },
          },
          tell: { type: 'string', description: 'One concise sentence pointing out the subtle AI tell in B.' },
        },
        required: ['messages', 'tell'],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Gemini returned an empty response for chat challenge.');
  }
  const parsed = JSON.parse(text) as {
    messages: Array<{ sender: string; text: string; delayLabel: string }>;
    tell: string;
  };

  return {
    prompt,
    messages: parsed.messages.slice(0, 4).map((m) => ({
      sender: m.sender === 'A' ? 'A' : 'B',
      text: String(m.text),
      delayLabel: String(m.delayLabel || '1.2s'),
    })),
    isAI: true,
    tell: parsed.tell,
    origin: 'gemini-live',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(ai),
      wikipediaEndpoint: true,
    });
  });

  app.post('/api/challenge/wiki', async (req, res) => {
    try {
      const requested = req.body?.forceType as 'real' | 'ai' | undefined;
      const pickAI =
        requested === 'ai' ? true : requested === 'real' ? false : Math.random() < 0.5;
      const item = pickAI
        ? await generateFakeWikiSummary()
        : await fetchRealWikipediaSummary();
      res.json(item);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to build wiki challenge';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/challenge/chat', async (_req, res) => {
    try {
      const item = await generateAIChatTranscript();
      res.json(item);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to build chat challenge';
      res.status(502).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (isProd && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, HOST, () => {
    console.log(`BEAT THE FORGER running on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
