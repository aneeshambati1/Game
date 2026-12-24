import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

type Request = IncomingMessage;
type Response = ServerResponse & {
  status(code: number): Response;
  json(value: unknown): Response;
};

const requests = new Map<string, { count: number; resetAt: number }>();
const MAX_REQUESTS = 8;
const WINDOW_MS = 60_000;

function allowRequest(req: IncomingMessage): boolean {
  const forwarded = req.headers['x-forwarded-for'];
  const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0])?.trim() || 'unknown';
  const now = Date.now();
  const current = requests.get(ip);
  if (!current || current.resetAt <= now) {
    requests.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (current.count >= MAX_REQUESTS) return false;
  current.count += 1;
  return true;
}

export default async function handler(req: Request, res: Response) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  if (!allowRequest(req)) return res.status(429).json({ error: 'Too many live challenge requests. Try again shortly.' });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: 'Live Gemini rounds are not configured; curated rounds remain available.' });
  }

  try {
    const { GoogleGenAI } = await import('@google/genai');
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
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
        'Write a believable casual human-or-AI guessing-game chat. Sound naturally human with short texting rhythm and one subtle, fair AI tell. Avoid profanity, personal attacks, sexual content, politics, medicine, and personally identifying content.',
      input: 'Write a short chat exchange responding to this opener: "' + prompt +
        '". Produce 2 to 4 messages, beginning with A and including at least one B reply. Each message must be under 95 characters. Return JSON matching the schema.',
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
    if (!output) return res.status(502).json({ error: 'Gemini returned an empty challenge.' });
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
      return res.status(502).json({ error: 'The generated challenge did not pass validation.' });
    }
    return res.status(200).json({
      id: randomUUID(),
      prompt,
      messages,
      isAI: true,
      tell: String(parsed.tell || '').slice(0, 240),
      origin: 'gemini-live',
    });
  } catch {
    return res.status(502).json({ error: 'A live challenge could not be generated.' });
  }
}

export const config = { maxDuration: 30, regions: ['bom1'] };
