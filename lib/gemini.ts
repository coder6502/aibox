import { GoogleGenAI } from '@google/genai';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
  throw new Error(
    'Missing GEMINI_API_KEY env var. Set it in Vercel Project Settings → Environment Variables. Never hardcode this.'
  );
}

export const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

/**
 * Calls Gemini and forces a JSON response matching the given schema.
 * This replaces fragile patterns like parseInt(response.text) or
 * response.text.replace(/```json/g, '') that break silently.
 */
export async function generateStructured<T = any>(params: {
  prompt: string;
  schema: Record<string, any>;
  model?: string;
}): Promise<T> {
  const { prompt, schema, model = 'gemini-2.5-flash' } = params;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: schema,
    },
  });

  const text = response.text?.trim();
  if (!text) throw new Error('Empty response from Gemini');

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error('Gemini did not return valid JSON despite structured mode: ' + text.slice(0, 200));
  }
}

export async function generateText(params: { prompt: string; model?: string }): Promise<string> {
  const { prompt, model = 'gemini-2.5-flash' } = params;
  const response = await ai.models.generateContent({ model, contents: prompt });
  return response.text ?? '';
}
