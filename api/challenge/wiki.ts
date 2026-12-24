import type { IncomingMessage, ServerResponse } from 'node:http';
import { generateJson } from '../_lib/gemini';

type VercelRequest = IncomingMessage & { body?: unknown };
type VercelResponse = ServerResponse & {
  status(code: number): VercelResponse;
  json(payload: unknown): VercelResponse;
};

interface WikiChallenge {
  title: string;
  subtitle: string;
  extract: string;
  tell: string;
  highlightPhrase: string;
}

function acceptableSummary(data: Record<string, unknown>) {
  const title = typeof data.title === 'string' ? data.title : '';
  const extract = typeof data.extract === 'string' ? data.extract : '';
  return data.type !== 'disambiguation' &&
    title.length >= 3 && title.length <= 60 &&
    extract.length >= 110 && extract.length <= 480 &&
    !/\b(war|massacre|holocaust|nazi|genocide|murder|terrorist|election|politician|killed|died of|bombing)\b/i.test(extract);
}

const wikiSchema = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    subtitle: { type: 'string' },
    extract: { type: 'string' },
    tell: { type: 'string' },
    highlightPhrase: { type: 'string' },
  },
  required: ['title', 'subtitle', 'extract', 'tell', 'highlightPhrase'],
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  const forceType = (req.body as { forceType?: string } | undefined)?.forceType;
  const isAI = forceType === 'ai' || (for¶»§q«^