import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { generateJson } from '../_lib/gemini';

type VercelResponse = ServerResponse & {
  status(code: number): VercelResponse;
  json(payload: unknown): VercelResponse;
};

interface GeneratedChat {
  prompt: string;
  messages: Array<{ sender: 'A' | 'B'; text: string; delayLabel: string }>;
  tell: string;
}

const schema = {
  type: 'object',
  properties: {
    prompt: { type: 'string' },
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
  required: ['prompt', 'messages', 'tell'],
};

const prompts = [
  'what is the weirdest thing in your fridge right now?',
  'quick: explain why your phone charger is always missing',
  'what song gets stuck in your head at 2 am?',
  'what tiny habit ruins your whole morning?',
  'would you rather lose all keys or forget your Wi-Fi password?',
  'be honest, did you actually read the terms or click agree?',
];

export default async function handler(req: IncomingMessage, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    const see¶»§q«^