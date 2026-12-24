import type { IncomingMessage, ServerResponse } from 'node:http';

type Response = ServerResponse & {
  status(code: number): Response;
  json(value: unknown): Response;
};

export default function handler(_req: IncomingMessage, res: Response) {
  return res.status(200).json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    wikipediaEndpoint: true,
  });
}
