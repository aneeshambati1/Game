import type { IncomingMessage, ServerResponse } from 'node:http';

type Request = IncomingMessage & { body?: { forceType?: 'real' | 'ai' } };
type Response = ServerResponse & {
  status(code: number): Response;
  json(value: unknown): Response;
};

function isGoodWikiArticle(data: Record<string, unknown>): boolean {
  const title = typeof data.title === 'string' ? data.title : '';
  const extract = typeof data.extract === 'string' ? data.extract : '';
  if (data.type === 'disambiguation') return false;
  if (title.length < 3 || title.length > 60) return false;
  if (extract.length < 110 || extract.length > 480) return false;
  return !/\b(war|massacre|holocaust|nazi|genocide|murder|terrorist|election|politician|killed|died of|bombing)\b/i.test(extract);
}

async function fetchRealWikipediaSummary() {
  let lastError = 'No suitable Wikipedia article was returned.';
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const response = await fetch('https://en.wikipedia.org/api/rest_v1/page/random/summary', {
        redirect: 'follow',
        headers: { 'User-Agent': 'BeatTheForger/1.0 (https://en.wikipedia.org/api/rest_v1/)' },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) {
        lastError = 'Wikipedia returned HTTP ' + response.status;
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
        origin: 'wikipedia-live' as const,
      };
    } catch (error) {
      lastError = error instanceof Error ? error.message : 'Wikipedia request failed.';
    }
  }
  throw new Error(lastError);
}

async function generateFakeWikiSummary() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const error = new Error('GEMINI_API_KEY is not configured on the server.');
    (error as Error & { statusCode?: number }).statusCode = 503;
    throw error;
  }
  const { GoogleGenAI } = await import('@google/genai');
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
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
      'Write completely invented, dry, deadpan Wikipedia-style lead paragraphs for a guessing game. Use fictional proper nouns, places and dates. Never mention real living people, real wars, disasters, medicine or news. Plant exactly one subtle factual tell.',
    input: 'Write one invented Wikipedia-style article summary about ' + topic +
      '. Keep the extract to 2-3 sentences (200-310 characters). Return JSON matching the schema.',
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
  const parsed = JSON.parse(output) as {
    title: string; subtitle: string; extract: string; tell: string; highlightPhrase: string;
  };
  if (
    parsed.title.length < 3 || parsed.title.length > 60 ||
    parsed.extract.length < 200 || parsed.extract.length > 480 ||
    !parsed.tell || !parsed.highlightPhrase || !parsed.extract.includes(parsed.highlightPhrase)
  ) throw new Error('Gemini returned a wiki challenge that failed validation.');
  return {
    title: parsed.title,
    subtitle: parsed.subtitle,
    extract: parsed.extract,
    isAI: true,
    sourceUrl: null,
    tell: parsed.tell,
    highlightPhrase: parsed.highlightPhrase,
    origin: 'gemini-live' as const,
  };
}

export default async function handler(req: Request, res: Response) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    const requested = req.body?.forceType;
    const pickAI = requested === 'ai' ? true : requested === 'real' ? false : Math.random() < 0.5;
    const item = pickAI ? await generateFakeWikiSummary() : await fetchRealWikipediaSummary();
    return res.status(200).json(item);
  } catch (error) {
    const status = Number((error as { statusCode?: number })?.statusCode) || 502;
    return res.status(status).json({
      error: status === 503 ? 'Live Gemini rounds are not configured.' : 'A challenge could not be generated.',
    });
  }
}

export const config = { maxDuration: 30, regions: ['bom1'] };
