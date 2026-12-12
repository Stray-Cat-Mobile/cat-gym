import { GoogleGenAI } from '@google/genai';
import type { ExerciseDto, WorkoutSessionDto } from './db.ts';
import type { AppStore, MochiContextData } from './store.ts';

export type AiMode = 'gemini' | 'local-coach';

const PLACEHOLDER_KEYS = new Set([
  'my_gemini_api_key',
  'your_gemini_api_key',
  'your_api_key',
  'gemini_api_key',
  'placeholder',
  'changeme',
  'test',
  'none',
]);

const PLACEHOLDER_URL_TOKENS = [
  'my_gemini',
  'your_gemini',
  'my_api',
  'your_api',
  'placeholder',
  'changeme',
  'example.com',
  'example.org',
  '...',
];

export function getConfiguredGeminiKey(): string | null {
  const raw = process.env.GEMINI_API_KEY;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length < 16) return null;
  const lower = trimmed.toLowerCase();
  if (
    PLACEHOLDER_KEYS.has(lower) ||
    lower.startsWith('my_') ||
    lower.startsWith('<') ||
    lower.includes('placeholder')
  ) {
    return null;
  }
  return trimmed;
}

function validateGeminiBaseUrlCandidate(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^https?:\/\//i.test(trimmed)) return null;

  const lower = trimmed.toLowerCase();
  if (lower.includes('<') || lower.includes('>')) {
    return null;
  }
  for (const token of PLACEHOLDER_URL_TOKENS) {
    if (lower.includes(token)) {
      return null;
    }
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname) {
      return null;
    }
  } catch {
    return null;
  }

  return trimmed.replace(/\/+$/, '');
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

type MochiContext = Pick<MochiContextData, 'userState' | 'exercises' | 'recentSessions'>;

function formatRecentSessionSummary(sessions: WorkoutSessionDto[]): string {
  if (sessions.length === 0) {
    return 'Chưa có buổi tập nào được ghi lại.';
  }
  return sessions
    .map(
      (s) =>
        `${s.dateKey}: "${s.workoutTitle}" (${s.durationMinutes} phút, ${s.completedExercises}/${s.totalExercises} bài, cảm nhận: ${s.mood})`
    )
    .join('; ');
}

function buildLocalMochiReply(message: string, ctx: MochiContext): string {
  const q = message.toLowerCase();
  const { userState, exercises, recentSessions } = ctx;
  const name = userState.displayName || 'bạn';
  const libraryNames = exercises.filter((e) => e.inLibrary).map((e) => e.name);
  const customExercises = exercises.filter((e) => e.isCustom);

  const pickByGroup = (group: ExerciseDto['group'], limit = 2): string =>
    exercises
      .filter((e) => e.group === group && e.inLibrary)
      .slice(0, limit)
      .map((e) => e.name)
      .join(', ');

  if (q.includes('squat') || q.includes('đầu gối') || q.includes('gối') || q.includes('mông') || q.includes('đùi')) {
    return [
      `Meo meo, ${name} cứ yên tâm nhé! Khi tập Squat không tạ, bạn nhớ 3 điểm an toàn này:`,
      `• Mở rộng chân bằng vai, mũi chân hơi hướng nhẹ ra ngoài và đẩy hông ra sau như đang ngồi xuống ghế.`,
      `• Giữ đầu gối mở cùng hướng với mũi chân, không đổ chụm vào trong và không cần hạ quá sâu ngay từ đầu.`,
      `• Nếu gối vẫn hơi mỏi, mình đổi sang ${pickByGroup('lower', 2) || 'Nâng hông cơ bản'} cực êm khớp nhé!`,
    ].join('\n');
  }

  if (q.includes('10 phút') || q.includes('nhẹ nhàng') || q.includes('hôm nay') || q.includes('gợi ý') || q.includes('bài tập')) {
    const goalHint =
      userState.goal === 'Thư giãn cơ thể'
        ? pickByGroup('stretch', 3)
        : userState.goal === 'Tăng sức bền'
          ? `${pickByGroup('lower', 2)}, ${pickByGroup('upper', 1)}`
          : `${pickByGroup('lower', 1)}, ${pickByGroup('core', 1)}, ${pickByGroup('stretch', 1)}`;
    const customNote =
      customExercises.length > 0
        ? ` Bạn cũng có bài tự tạo "${customExercises[0].name}" sẵn sàng trong thư viện đấy!`
        : '';
    return [
      `Với mục tiêu "${userState.goal}" (${userState.sessionMinutes} phút/buổi), Mochi gợi ý lộ trình nhẹ nhàng cho ${name} nè:`,
      `• 2 phút: Khởi động xoay khớp làm ấm vai, hông và cổ chân.`,
      `• 6–8 phút: Tập chậm 2 hiệp mỗi bài với ${goalHint}.`,
      `• 2 phút cuối: Thả lỏng nhịp thở với Tư thế Em bé thư giãn.${customNote}`,
    ].join('\n');
  }

  if (q.includes('ăn') || q.includes('dinh dưỡng') || q.includes('nước') || q.includes('uống') || q.includes('bữa')) {
    return [
      `Mochi mách ${name} mẹo ăn uống nhẹ nhàng trước và sau buổi tập ${userState.sessionMinutes} phút nè:`,
      `• Trước tập 30–60 phút: Chọn món dễ tiêu như 1 quả chuối chín, vài lát táo hoặc nửa hộp sữa chua không đường.`,
      `• Trong và sau tập: Nhấp từng ngụm nước lọc nhỏ, sau đó bổ sung đạm nhẹ (trứng, đậu hũ, ức gà hoặc sữa đậu nành) để cơ bắp phục hồi êm ái.`,
      `• Tránh ăn quá no sát giờ tập để bụng luôn nhẹ nhõm nhé!`,
    ].join('\n');
  }

  if (q.includes('lưng') || q.includes('vai') || q.includes('cổ') || q.includes('giãn') || q.includes('mỏi') || q.includes('đau')) {
    return [
      `Nghe thấy ${name} hơi mỏi là Mochi muốn vỗ về ngay! Bạn thử chuỗi giãn cơ dịu nhẹ này trong 5 phút nhé:`,
      `• ${pickByGroup('core', 1) || 'Tư thế Mèo – Bò'}: Chuyển động chậm theo nhịp hít thở để thả lỏng cột sống.`,
      `• ${pickByGroup('stretch', 2) || 'Mở vai và lồng ngực, Tư thế Em bé thư giãn'}: Giữ mỗi tư thế 25–30 giây, không ép căng quá mức.`,
      `Nếu có vùng nào đau nhói bất thường, bạn nhớ dừng lại và nghỉ ngơi nhé!`,
    ].join('\n');
  }

  if (q.includes('chuỗi') || q.includes('tiến độ') || q.includes('thống kê') || q.includes('động lực') || q.includes('mệt')) {
    if (userState.totalSessions === 0) {
      return `Chào ${name}! Bạn sắp bắt đầu buổi tập đầu tiên cho mục tiêu "${userState.goal}" rồi đó. Chỉ cần 10–15 phút khởi động nhẹ hôm nay là đủ tạo đà cho chuỗi ngày đầu tiên cùng Mochi rồi!`;
    }
    const last = recentSessions[0];
    const lastLine = last
      ? ` Buổi gần nhất (${last.dateKey}) bạn tập "${last.workoutTitle}" với cảm nhận "${last.mood}".`
      : '';
    return `Tuyệt vời lắm ${name}! Bạn đã tích lũy ${userState.totalSessions} buổi tập (${userState.totalMinutes} phút) và đang giữ chuỗi ${userState.streakDays} ngày cho mục tiêu "${userState.goal}".${lastLine} Cứ giữ nhịp đều ${userState.weeklyFrequency} buổi/tuần là cơ thể sẽ khỏe lên từng chút một!`;
  }

  const sampleList = libraryNames.slice(0, 3).join(', ');
  const progressText =
    userState.totalSessions > 0
      ? `Bạn đang có ${userState.totalSessions} buổi tập (${userState.totalMinutes} phút, chuỗi ${userState.streakDays} ngày)`
      : `Bạn đang hướng tới mục tiêu "${userState.goal}" (${userState.weeklyFrequency} buổi/tuần, ${userState.sessionMinutes} phút/buổi)`;

  return [
    `Meo! Mochi đã nghe rõ câu hỏi của ${name} rồi nè.`,
    `${progressText}. Với thư viện ${exercises.length} bài tập hiện có (như ${sampleList}), mình khuyên bạn tập chậm theo nhịp thở và ưu tiên cảm giác dễ chịu ở khớp.`,
    `Bạn muốn Mochi hướng dẫn chi tiết động tác nào trong danh sách hay lên nhanh một buổi tập ${userState.sessionMinutes} phút cho hôm nay không?`,
  ].join('\n');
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
    const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
    const { userState, exercises, recentSessions } = ctx;

    const exerciseNames = exercises.map((e) => `${e.name} (${e.groupLabel})`).join(', ');
    const systemInstruction = [
      'Bạn là mèo Mochi, huấn luyện viên gym ấm áp, dễ thương, kiên nhẫn của ứng dụng SakuraGym dành cho người mới bắt đầu.',
      `Hồ sơ người dùng: tên "${userState.displayName}", mục tiêu "${userState.goal}", lịch ${userState.weeklyFrequency} buổi/tuần, thời lượng ${userState.sessionMinutes} phút/buổi, chuỗi ${userState.streakDays} ngày, tổng ${userState.totalSessions} buổi (${userState.totalMinutes} phút), cảm nhận gần nhất "${userState.lastWorkoutMood}".`,
      `Buổi tập gần đây: ${formatRecentSessionSummary(recentSessions)}.`,
      `Thư viện bài tập hiện có của người dùng: ${exerciseNames}.`,
      'Hãy trả lời bằng tiếng Việt tự nhiên, gần gũi, khích lệ nhẹ nhàng và rõ ràng.',
      'Ưu tiên câu trả lời ngắn gọn (khoảng 2–4 câu hoặc gạch đầu dòng ngắn dễ đọc trên điện thoại), luôn chú trọng an toàn khớp cho người mới.',
    ].join(' ');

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
