import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '64kb' }));

interface IncomingMessage {
  role: 'user' | 'mochi';
  text: string;
}

interface MochiChatRequestBody {
  message?: string;
  history?: IncomingMessage[];
  userContext?: {
    displayName?: string;
    goal?: string;
    weeklyFrequency?: number;
    streakDays?: number;
  };
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('MISSING_GEMINI_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.post('/api/mochi-chat', async (req, res) => {
  try {
    const body = (req.body ?? {}) as MochiChatRequestBody;
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    if (!message) {
      res.status(400).json({ error: 'Vui lòng nhập câu hỏi cho mèo Mochi.' });
      return;
    }

    if (message.length > 1000) {
      res.status(400).json({ error: 'Câu hỏi hơi dài, bạn rút gọn dưới 1000 ký tự nhé.' });
      return;
    }

    const ai = getGeminiClient();
    const userName = body.userContext?.displayName || 'Linh';
    const goal = body.userContext?.goal || 'Giữ dáng nhẹ nhàng';
    const weeklyFrequency = body.userContext?.weeklyFrequency ?? 4;
    const streakDays = body.userContext?.streakDays ?? 4;

    const systemInstruction = [
      'Bạn là mèo Mochi, huấn luyện viên gym ấm áp, dễ thương, kiên nhẫn của ứng dụng SakuraGym dành cho người mới bắt đầu.',
      `Người dùng tên là ${userName}, mục tiêu: "${goal}", lịch tập ${weeklyFrequency} buổi/tuần, hiện đang có chuỗi ${streakDays} ngày tập.`,
      'Hãy trả lời bằng tiếng Việt tự nhiên, gần gũi, khích lệ nhẹ nhàng và rõ ràng.',
      'Ưu tiên câu trả lời ngắn gọn (khoảng 2–4 câu hoặc danh sách gạch đầu dòng ngắn gọn, dễ đọc trên điện thoại), không dùng thuật ngữ quá nặng và luôn chú trọng an toàn khớp cho người mới.',
    ].join(' ');

    const historyItems = Array.isArray(body.history) ? body.history.slice(-8) : [];
    const contents = [
      ...historyItems
        .filter((item) => item && typeof item.text === 'string' && item.text.trim().length > 0)
        .map((item) => ({
          role: item.role === 'user' ? 'user' : 'model',
          parts: [{ text: item.text.trim().slice(0, 1000) }],
        })),
      {
        role: 'user',
        parts: [{ text: message }],
      },
    ];

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction,
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
      },
    });

    const reply = response.text?.trim();
    if (!reply) {
      res.status(502).json({
        error: 'Mochi chưa nhận được phản hồi từ Gemini, bạn thử gửi lại nhé!',
      });
      return;
    }

    res.json({ reply });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    if (errMsg === 'MISSING_GEMINI_API_KEY') {
      res.status(503).json({
        error:
          'Trợ lý AI chưa được kết nối khóa Gemini trên máy chủ. Hãy kiểm tra mục Settings > Secrets.',
      });
      return;
    }
    if (errMsg.includes('PERMISSION_DENIED') || errMsg.includes('API_KEY_INVALID') || errMsg.includes('403')) {
      res.status(403).json({
        error:
          'Khóa Gemini API không hợp lệ hoặc bị từ chối quyền. Vui lòng kiểm tra lại trong Settings > Secrets.',
      });
      return;
    }
    if (errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) {
      res.status(429).json({
        error:
          'Mochi đang nhận quá nhiều câu hỏi lúc này (vượt hạn mức Gemini). Bạn đợi một chút rồi thử lại nhé!',
      });
      return;
    }
    console.error('Mochi chat error:', err);
    res.status(500).json({
      error: 'Không thể kết nối Trợ lý AI Mèo Mochi lúc này. Bạn thử lại sau vài giây nhé!',
    });
  }
});

async function startServer(): Promise<void> {
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SakuraGym server running at http://localhost:${PORT}`);
  });
}

void startServer();
