import type { IncomingMessage, ServerResponse } from 'node:http';

type VercelResponse = ServerResponse & {
  status(code: number): VercelResponse;
  json(payload: unknown): VercelResponse;
};

export default function handler(_req: IncomingMessage, res: VercelResponse) {
  return res.status(200).json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    wikipediaEndpoint: true,
  });
}
