import type { IncomingMessage, ServerResponse } from 'node:http';
import { generateAIChatTranscript } from '../_lib/gemini';

type Request = IncomingMessage & { body?: unknown };
type Response = ServerResponse & {
  status(code: number): Response;
  json(value: unknown): Response;
};

const requestWindow = new Map<string, { count: number; resetAt: number }>();
const LIMIT = 8;
const WINDOW_MS = 60_000;

function allowRequest(req: IncomingMessage): boolean {
  const forwarded = req.headers['x-forwarded-for'];
  const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0])?.trim() || 'unknown';
  const now = Date.now();
  const record = requestWindow.get(ip);
  if (!record || record.resetAt <= now) {
    requestWindow.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (record.count >= LIMIT) return false;
  record.count += 1;
  return true;
}

export default async function handler(req: Request, res: Response) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  if (!allowRequest(req)) return res.status(429).json({ error: 'Too many live challenge requests. Try again shortly.' });
  try {
    const item = await generateAIChatTranscript();
    return res.status(200).json({ id: crypto.randomUUID(), ...item });
  } catch (error) {
    const status = Number((error as { statusCode?: number })?.statusCode) || 502;
    return res.status(status).json({
      error: status === 503 ? 'Live Gemini rounds are not configured; curated rounds remain available.' : 'A live challenge could not be generated.',
    });
  }
}

export const config = { maxDuration: 30, regions: ['bom1'] };
