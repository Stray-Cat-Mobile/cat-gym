import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response, type Router } from 'express';
import {
  clearSessionCookie,
  extractSessionToken,
  HttpError,
  setSessionCookie,
} from './auth.ts';
import { normalizeDateKey } from './db.ts';
import { generateMochiReply, getAiMode, isGeminiConfigured } from './mochiService.ts';
import type { AppStore } from './store.ts';

type RouteHandler = (req: Request, res: Response, next: NextFunction) => Promise<void> | void;

function wrap(fn: RouteHandler): RouteHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function createApiRouter(store: AppStore): Router {
  const router = express.Router();

  async function requireAuth(req: Request) {
    const token = extractSessionToken(req);
    const resolved = await store.resolveAuthenticatedUser(token);
    if (!resolved) {
      throw new HttpError(401, 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.');
    }
    return resolved;
  }

  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      db: store.dbType,
      aiConfigured: isGeminiConfigured(),
      aiMode: getAiMode(),
    });
  });

  router.get(
    '/bootstrap',
    wrap(async (req, res) => {
      const todayDateKey = normalizeDateKey(req.query.dateKey);
      const bundle = await store.bootstrap(extractSessionToken(req), todayDateKey);
      setSessionCookie(req, res, bundle.token);

      res.json({
        sessionToken: bundle.token,
        authUser: bundle.authUser,
        userState: bundle.userState,
        exercises: bundle.exercises,
        sessions: bundle.sessions,
        notifications: bundle.notifications,
        chatMessages: bundle.chatMessages,
        aiMode: getAiMode(),
        aiConfigured: isGeminiConfigured(),
        todayDateKey,
      });
    })
  );

  router.post(
    '/auth/register',
    wrap(async (req, res) => {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const todayDateKey = normalizeDateKey(req.query.dateKey ?? body.dateKey);
      const bundle = await store.registerOrUpgradeUser({
        token: extractSessionToken(req),
        email: body.email,
        password: body.password,
        displayName: body.displayName,
        todayDateKey,
      });
      setSessionCookie(req, res, bundle.token);
      res.status(201).json({
        sessionToken: bundle.token,
        authUser: bundle.authUser,
        userState: bundle.userState,
        exercises: bundle.exercises,
        sessions: bundle.sessions,
        notifications: bundle.notifications,
        chatMessages: bundle.chatMessages,
      });
    })
  );

  router.post(
    '/auth/login',
    wrap(async (req, res) => {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const todayDateKey = normalizeDateKey(req.query.dateKey ?? body.dateKey);
      const bundle = await store.loginWithCredentials({
        email: body.email,
        password: body.password,
        todayDateKey,
      });
      setSessionCookie(req, res, bundle.token);
      res.json({
        sessionToken: bundle.token,
        authUser: bundle.authUser,
        userState: bundle.userState,
        exercises: bundle.exercises,
        sessions: bundle.sessions,
        notifications: bundle.notifications,
        chatMessages: bundle.chatMessages,
      });
    })
  );

  router.post(
    '/auth/logout',
    wrap(async (req, res) => {
      await store.logoutSession(extractSessionToken(req));
      clearSessionCookie(res);
      res.json({ ok: true });
    })
  );

  router.patch(
    '/profile',
    wrap(async (req, res) => {
      const { user } = await requireAuth(req);
      const body = (req.body ?? {}) as Record<string, unknown>;
      const todayDateKey = normalizeDateKey(req.query.dateKey ?? body.dateKey);
      const result = await store.updateProfile(user.id, body, todayDateKey);
      res.json(result);
    })
  );

  router.post(
    '/profile/reset',
    wrap(async (req, res) => {
      const { user } = await requireAuth(req);
      const todayDateKey = normalizeDateKey(req.query.dateKey);
      const result = await store.resetJourney(user.id, todayDateKey);
      res.json(result);
    })
  );

  router.get(
    '/exercises',
    wrap(async (req, res) => {
      const resolved = await store.resolveAuthenticatedUser(extractSessionToken(req));
      const exercises = await store.listExercises(resolved?.user.id ?? null);
      res.json({ exercises });
    })
  );

  router.post(
    '/exercises',
    wrap(async (req, res) => {
      const { user } = await requireAuth(req);
      const body = (req.body ?? {}) as Record<string, unknown>;
      const exercise = await store.createExercise(user.id, body);
      res.status(201).json({ exercise });
    })
  );

  router.delete(
    '/exercises/:id',
    wrap(async (req, res) => {
      const { user } = await requireAuth(req);
      await store.deleteExercise(user.id, req.params.id);
      res.json({ ok: true });
    })
  );

  router.post(
    '/favorites/:exerciseId/toggle',
    wrap(async (req, res) => {
      const { user } = await requireAuth(req);
      const result = await store.toggleFavorite(user.id, req.params.exerciseId);
      res.json(result);
    })
  );

  router.post(
    '/today-exercises/:exerciseId/toggle',
    wrap(async (req, res) => {
      const { user } = await requireAuth(req);
      const body = (req.body ?? {}) as Record<string, unknown>;
      const dateKey = normalizeDateKey(body.dateKey ?? req.query.dateKey);
      const result = await store.toggleTodayExercise(user.id, req.params.exerciseId, dateKey);
      res.json(result);
    })
  );

  router.get(
    '/sessions',
    wrap(async (req, res) => {
      const { user } = await requireAuth(req);
      let month: string | undefined;
      if (req.query.month !== undefined) {
        if (typeof req.query.month !== 'string') {
          throw new HttpError(400, 'Tham số month phải có định dạng YYYY-MM.');
        }
        month = req.query.month;
      }
      const sessions = await store.listSessions(user.id, month);
      res.json({ sessions });
    })
  );

  router.post(
    '/sessions',
    wrap(async (req, res) => {
      const { user } = await requireAuth(req);
      const body = (req.body ?? {}) as Record<string, unknown>;
      const result = await store.createSession(user.id, body);
      res.status(201).json(result);
    })
  );

  router.delete(
    '/sessions/:id',
    wrap(async (req, res) => {
      const { user } = await requireAuth(req);
      const todayDateKey = normalizeDateKey(req.query.dateKey);
      const result = await store.deleteSession(user.id, req.params.id, todayDateKey);
      res.json({
        ok: true,
        userState: result.userState,
      });
    })
  );

  router.get(
    '/notifications',
    wrap(async (req, res) => {
      const { user } = await requireAuth(req);
      const result = await store.listNotifications(user.id);
      res.json(result);
    })
  );

  router.patch(
    '/notifications/:id/read',
    wrap(async (req, res) => {
      const { user } = await requireAuth(req);
      const result = await store.markNotificationRead(user.id, req.params.id);
      res.json(result);
    })
  );

  router.post(
    '/notifications/read-all',
    wrap(async (req, res) => {
      const { user } = await requireAuth(req);
      await store.markAllNotificationsRead(user.id);
      res.json({ unreadNotificationIds: [] });
    })
  );

  router.delete(
    '/notifications/:id',
    wrap(async (req, res) => {
      const { user } = await requireAuth(req);
      const result = await store.deleteNotification(user.id, req.params.id);
      res.json({
        ok: true,
        unreadNotificationIds: result.unreadNotificationIds,
      });
    })
  );

  router.get(
    '/chat/messages',
    wrap(async (req, res) => {
      const { user } = await requireAuth(req);
      const messages = await store.listChatMessages(user.id);
      res.json({ messages });
    })
  );

  router.delete(
    '/chat/messages',
    wrap(async (req, res) => {
      const { user } = await requireAuth(req);
      const messages = await store.clearChatMessages(user);
      res.json({ messages });
    })
  );

  router.post(
    '/mochi-chat',
    wrap(async (req, res) => {
      const { user } = await requireAuth(req);
      const body = (req.body ?? {}) as Record<string, unknown>;
      const message = typeof body.message === 'string' ? body.message.trim() : '';

      if (!message) {
        throw new HttpError(400, 'Vui lòng nhập câu hỏi cho mèo Mochi.');
      }
      if (message.length > 1000) {
        throw new HttpError(400, 'Câu hỏi hơi dài, bạn rút gọn dưới 1000 ký tự nhé.');
      }

      const userMsgId = `chat_u_${crypto.randomUUID()}`;
      const userMessage = await store.insertChatMessage({
        id: userMsgId,
        userId: user.id,
        role: 'user',
        text: message,
        isError: false,
        createdAt: new Date().toISOString(),
      });

      const todayDateKey = normalizeDateKey(req.query.dateKey ?? body.dateKey);
      const { reply, aiMode } = await generateMochiReply(
        store,
        user.id,
        message,
        userMsgId,
        todayDateKey
      );

      const mochiMessage = await store.insertChatMessage({
        id: `chat_m_${crypto.randomUUID()}`,
        userId: user.id,
        role: 'mochi',
        text: reply,
        isError: false,
        createdAt: new Date(Date.now() + 1).toISOString(),
      });

      res.json({
        userMessage,
        mochiMessage,
        reply,
        aiMode,
      });
    })
  );

  return router;
}
