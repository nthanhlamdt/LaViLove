/**
 * Gọi AI qua OpenRouter (openrouter.ai): một khoá dùng được cho nhiều model
 * (Llama, Gemini, Claude, GPT...). Khoá chỉ nằm trên máy chủ, không bao giờ nằm trong app.
 */
import { env, configured } from '../config/env.js';
import { AiUsage } from '../models/index.js';
import { todayKey } from '../utils/day.js';

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

export class AiError extends Error {
  constructor(message: string, public readonly status = 500) {
    super(message);
    this.name = 'AiError';
  }
}

type OpenRouterResponse = {
  model?: string;
  choices?: { message?: { content?: string }; finish_reason?: string }[];
  usage?: { total_tokens?: number };
  error?: { message?: string; metadata?: { raw?: string } };
};

const SYSTEM_PROMPT =
  'Bạn là trợ lý dễ thương của app Love dành cho các cặp đôi Việt Nam. ' +
  'Luôn trả lời bằng tiếng Việt, giọng ấm áp, ngắn gọn, tôn trọng và phù hợp mọi lứa tuổi.';

/** Gửi tin nhắn tới AI và nhận câu trả lời dạng chữ */
export async function chat(messages: ChatMessage[], opts: { json?: boolean; maxTokens?: number } = {}) {
  if (!configured.ai) throw new AiError('Chưa có OPENROUTER_API_KEY trong .env.local', 503);

  const res = await fetch(`${env.OPENROUTER_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'X-Title': env.OPENROUTER_APP_NAME,
    },
    body: JSON.stringify({
      // Nhiều model: OpenRouter thử lần lượt, model nào rảnh thì dùng model đó
      ...(env.OPENROUTER_MODEL.length > 1
        ? { models: env.OPENROUTER_MODEL.slice(0, 3) }
        : { model: env.OPENROUTER_MODEL[0] }),
      messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages],
      // Model "biết suy nghĩ" tiêu tốn thêm token cho phần suy nghĩ, nên để dư
      max_tokens: opts.maxTokens ?? 2000,
      reasoning: { effort: 'low', exclude: true },
      temperature: 0.9,
      ...(opts.json ? { response_format: { type: 'json_object' } } : {}),
    }),
    signal: AbortSignal.timeout(60_000),
  });

  const data = (await res.json().catch(() => ({}))) as OpenRouterResponse;
  if (!res.ok) {
    const detail = data.error?.metadata?.raw ?? data.error?.message ?? res.statusText;
    if (res.status === 429) {
      throw new AiError(`AI đang quá tải hoặc hết lượt miễn phí, thử lại sau nhé. (${detail.slice(0, 160)})`, 429);
    }
    throw new AiError(`OpenRouter báo lỗi (${res.status}): ${detail}`, 502);
  }

  const choice = data.choices?.[0];
  const text = choice?.message?.content?.trim();
  if (!text) {
    const why = choice?.finish_reason === 'length' ? ' (hết số token cho phép, hãy tăng maxTokens)' : '';
    throw new AiError(`AI không trả lời gì${why}`, 502);
  }
  return { text, tokens: data.usage?.total_tokens ?? 0, model: data.model ?? env.OPENROUTER_MODEL[0] };
}

/** Như chat(), nhưng ép AI trả về JSON và tự đọc ra object */
export async function chatJson<T>(messages: ChatMessage[], maxTokens?: number): Promise<{ data: T; tokens: number }> {
  const { text, tokens } = await chat(messages, { json: true, maxTokens });
  // Một số model bọc JSON trong ```json ... ```
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try {
    return { data: JSON.parse(cleaned) as T, tokens };
  } catch {
    throw new AiError('AI trả về dữ liệu không đúng định dạng, thử lại nhé.', 502);
  }
}

/** Kiểm tra và tăng lượt dùng AI của một cặp đôi trong ngày */
export async function useAiQuota(coupleId: string, tokens = 0) {
  const day = todayKey();
  const usage = await AiUsage.findOneAndUpdate(
    { coupleId, day, count: { $lt: env.AI_DAILY_LIMIT_PER_COUPLE } },
    { $inc: { count: 1, tokens } },
    { returnDocument: 'after', upsert: false },
  );
  if (usage) return usage.count;

  // Chưa có bản ghi hôm nay → tạo mới; có rồi mà không tăng được → đã hết lượt
  const exists = await AiUsage.exists({ coupleId, day });
  if (exists) throw new AiError('Hôm nay hết lượt dùng AI rồi, mai quay lại nhé!', 429);
  await AiUsage.create({ coupleId, day, count: 1, tokens });
  return 1;
}

/* ---------- Các việc AI làm cho app (giai đoạn 8 của plan.md) ---------- */

export function suggestQuestions(interests: string[], count = 5) {
  return chatJson<{ questions: string[] }>([
    {
      role: 'user',
      content:
        `Tạo ${count} câu hỏi để hai người yêu nhau trò chuyện, sâu sắc nhưng nhẹ nhàng. ` +
        `Sở thích của họ: ${interests.join(', ') || 'chưa rõ'}. ` +
        'Trả về JSON dạng {"questions": ["..."]}.',
    },
  ]);
}

export function suggestChallenges(interests: string[], count = 3) {
  return chatJson<{ challenges: { title: string; description: string; category: string }[] }>([
    {
      role: 'user',
      content:
        `Gợi ý ${count} thử thách cho cặp đôi ở gần nhau, mỗi thử thách cần chụp ảnh làm bằng chứng khi xong. ` +
        `Sở thích: ${interests.join(', ') || 'chưa rõ'}. ` +
        'category là một trong: care, understanding, creative, date, photo, cooking, explore. ' +
        'Trả về JSON dạng {"challenges": [{"title": "...", "description": "...", "category": "..."}]}.',
    },
  ]);
}

export function suggestDateIdeas(interests: string[], city = 'Việt Nam', count = 3) {
  return chatJson<{ ideas: { title: string; description: string }[] }>([
    {
      role: 'user',
      content:
        `Gợi ý ${count} ý tưởng hẹn hò ở ${city}, chi phí hợp lý. Sở thích: ${interests.join(', ') || 'chưa rõ'}. ` +
        'Trả về JSON dạng {"ideas": [{"title": "...", "description": "..."}]}.',
    },
  ]);
}

export function summarizeMonth(monthLabel: string, highlights: string[]) {
  return chat(
    [
      {
        role: 'user',
        content:
          `Viết một đoạn tổng kết ngắn (khoảng 120 chữ) về tháng ${monthLabel} của một cặp đôi, ` +
          `chỉ dựa trên những điều có thật sau, không bịa thêm:\n- ${highlights.join('\n- ')}`,
      },
    ],
    { maxTokens: 400 },
  );
}
