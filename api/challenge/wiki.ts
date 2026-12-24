import type { IncomingMessage, ServerResponse } from 'node:http';
import { fetchRealWikipediaSummary, generateFakeWikiSummary } from '../_lib/gemini';

type Request = IncomingMessage & { body?: { forceType?: 'real' | 'ai' } };
type Response = ServerResponse & {
  status(code: number): Response;
  json(value: unknown): Response;
};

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
