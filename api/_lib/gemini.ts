type JsonSchema = Record<string, unknown>;

export async function generateJson<T>(
  systemInstruction: string,
  prompt: string,
  responseJsonSchema: JsonSchema,
): Promise<T> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const error = new Error('GEMINI_API_KEY is not configured for this deployment.');
    (error as Error & { status?: number }).status = 503;
    throw error;
  }

  const response = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseJsonSchema,
          temperature: 0.75,
          maxOutputTokens: 700,
        },
      }),
      signal: AbortSignal.timeout(25000),
    },
  );

  if (!response.ok) {
    const error = new Error('Gemini generation request failed.');
    (error as Error & { status?: number }).status = response.status === 429 ? 429 : 502;
    throw error;
  }

  const payload = await response.json() as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const output = payload.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? '')
    .joi¶»§q«^