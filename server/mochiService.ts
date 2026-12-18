import { GoogleGenAI } from '@google/genai';
import {
  buildLocalMochiReply,
  buildMochiSystemInstruction,
  validateGeminiBaseUrlCandidate,
  validateGeminiKeyCandidate,
  validateGeminiModelCandidate,
} from '../src/utils/mochiShared.ts';
import type { AppStore } from './store.ts';

export type AiMode = 'gemini' | 'local-coach';

export function getConfiguredGeminiKey(): string | null {
  return validateGeminiKeyCandidate(process.env.GEMINI_API_KEY);
}

export function getConfiguredGeminiBaseUrl(): string | null {
  const candidates = [process.env.GEMINI_BASE_URL, process.env.GEMINI_API_URL];
  for (const candidate of candidates) {
    const valid = validateGeminiBaseUrlCandidate(candidate);
    if (valid) return valid;
  }
  return null;
}

export function isGeminiConfigured(): boolean {
  return getConfiguredGeminiKey() !== null;
}

export function getAiMode(): AiMode {
  return isGeminiConfigured() ? 'gemini' : 'local-coach';
}

export async function generateMochiReply(
  store: AppStore,
  userId: string,
  userMessageText: string,
  excludeMessageId?: string
): Promise<{ reply: string; aiMode: AiMode }> {
  const ctx = await store.getMochiContext(userId);
  const apiKey = getConfiguredGeminiKey();
  const baseUrl = getConfiguredGeminiBaseUrl();

  if (!apiKey) {
    return {
      reply: buildLocalMochiReply(userMessageText, ctx),
      aiMode: 'local-coach',
    };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: baseUrl ? { baseUrl } : undefined,
    });
    const model = validateGeminiModelCandidate(process.env.GEMINI_MODEL);
    const systemInstruction = buildMochiSystemInstruction(ctx);

    const history = ctx.history
      .filter((m) => !m.isError && m.id !== excludeMessageId && m.text.trim().length > 0)
      .slice(-8);

    const contents = [
      ...history.map((item) => ({
        role: item.role === 'user' ? 'user' : 'model',
        parts: [{ text: item.text.trim().slice(0, 1000) }],
      })),
      {
        role: 'user',
        parts: [{ text: userMessageText }],
      },
    ];

    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction,
      },
    });

    const reply = response.text?.trim();
    if (reply) {
      return { reply, aiMode: 'gemini' };
    }
  } catch (err) {
    console.warn('Gemini fallback to local Mochi coach:', err instanceof Error ? err.message : err);
  }

  return {
    reply: buildLocalMochiReply(userMessageText, ctx),
    aiMode: 'local-coach',
  };
}
