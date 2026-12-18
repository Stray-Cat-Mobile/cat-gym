import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test, { after, describe } from 'node:test';
import { createApp, createAppAsync, type SakuraAppInstance } from '../server.ts';
import { EXERCISES } from '../src/data/sakuraData.ts';
import { BUILTIN_EXERCISES } from './db.ts';
import { getConfiguredGeminiBaseUrl, getConfiguredGeminiKey, getAiMode, isGeminiConfigured } from './mochiService.ts';
import { getConfiguredMongoUri } from './mongoStore.ts';

interface RunningServer {
  baseUrl: string;
  instance: SakuraAppInstance;
  close: () => Promise<void>;
}

async function startTestServer(dbPath: string): Promise<RunningServer> {
  const instance = createApp(dbPath);
  const server = http.createServer(instance.app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  if (!addr || typeof addr === 'string') {
    throw new Error('Expected TCP address');
  }
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    instance,
    close: async () => {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
      instance.close();
    },
  };
}

async function apiFetch<T = unknown>(
  baseUrl: string,
  urlPath: string,
  options: {
    method?: string;
    token?: string;
    cookie?: string;
    body?: unknown;
  } = {}
): Promise<{ status: number; data: T; headers: Headers }> {
  const headers: Record<string, string> = {};
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.cookie) {
    headers.Cookie = options.cookie;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json()) as T;
  return { status: res.status, data, headers: res.headers };
}

describe('SakuraGym Express + SQLite REST API', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sakuragym-test-'));
  const dbPath = path.join(tmpDir, 'sakuragym.db');
  const prevGeminiKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'MY_GEMINI_API_KEY';

  after(() => {
    if (prevGeminiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = prevGeminiKey;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  test('full API lifecycle and SQLite persistence across server reopen', async () => {
    let srv = await startTestServer(dbPath);
    const today = '2026-12-10';

    try {
      // 1. Health check
      const health = await apiFetch<{
        ok: boolean;
        db: string;
        aiConfigured: boolean;
        aiMode: string;
      }>(srv.baseUrl, '/api/health');
      assert.equal(health.status, 200);
      assert.equal(health.data.ok, true);
      assert.equal(health.data.db, 'sqlite');
      assert.equal(health.data.aiConfigured, false);
      assert.equal(health.data.aiMode, 'local-coach');

      // 2. Unauthenticated protected route returns 401
      const unauth = await apiFetch<{ error: string }>(srv.baseUrl, '/api/profile', {
        method: 'PATCH',
        body: { displayName: 'Test' },
      });
      assert.equal(unauth.status, 401);

      // 3. Bootstrap provisions guest user + 17 exercises + clean 0 stats
      const boot = await apiFetch<{
        sessionToken: string;
        authUser: { id: string; email: string | null; displayName: string; isGuest: boolean };
        userState: {
          displayName: string;
          streakDays: number;
          totalMinutes: number;
          totalSessions: number;
          unreadNotificationIds: string[];
        };
        exercises: Array<{
          id: string;
          group: string;
          inLibrary: boolean;
          inTodayWorkout: boolean;
          isCustom: boolean;
        }>;
        sessions: unknown[];
        notifications: Array<{ id: string; timeLabel: string; isRead: boolean }>;
        chatMessages: Array<{ id: string; role: string }>;
        aiMode: string;
        aiConfigured: boolean;
        todayDateKey: string;
      }>(srv.baseUrl, `/api/bootstrap?dateKey=${today}`);

      assert.equal(boot.status, 200);
      const token = boot.data.sessionToken;
      assert.ok(token.length >= 32);
      const setCookie = boot.headers.get('set-cookie') ?? '';
      assert.match(setCookie, /sakuragym_session=/);
      assert.match(setCookie, /HttpOnly/);
      assert.equal(boot.data.authUser.isGuest, true);
      assert.equal(boot.data.authUser.email, null);
      assert.equal(boot.data.userState.streakDays, 0);
      assert.equal(boot.data.userState.totalMinutes, 0);
      assert.equal(boot.data.userState.totalSessions, 0);
      assert.equal(boot.data.sessions.length, 0);
      assert.equal(boot.data.notifications.length, 1);
      assert.equal(boot.data.userState.unreadNotificationIds.length, 1);
      assert.equal(boot.data.chatMessages.length, 1);
      assert.equal(boot.data.todayDateKey, today);

      // Verify 17 built-in exercises (1 warmup + 4x4 library)
      assert.equal(boot.data.exercises.length, 17);
      const library = boot.data.exercises.filter((e) => e.inLibrary);
      assert.equal(library.length, 16);
      assert.equal(library.filter((e) => e.group === 'lower').length, 4);
      assert.equal(library.filter((e) => e.group === 'upper').length, 4);
      assert.equal(library.filter((e) => e.group === 'core').length, 4);
      assert.equal(library.filter((e) => e.group === 'stretch').length, 4);
      for (const originalId of [
        'warmup-joints',
        'bodyweight-squat',
        'glute-bridge',
        'light-shoulder-press',
        'wall-pushup',
        'cat-cow',
        'slow-crunch',
        'hamstring-stretch',
      ]) {
        assert.ok(boot.data.exercises.some((e) => e.id === originalId), `missing ${originalId}`);
      }

      // Cookie-based re-bootstrap returns same guest user
      const cookiePair = setCookie.split(';')[0];
      const bootAgain = await apiFetch<{ authUser: { id: string } }>(
        srv.baseUrl,
        `/api/bootstrap?dateKey=${today}`,
        { cookie: cookiePair }
      );
      assert.equal(bootAgain.status, 200);
      assert.equal(bootAgain.data.authUser.id, boot.data.authUser.id);

      // 4. PATCH /api/profile validation + update + onboarding notification
      const badProfile = await apiFetch<{ error: string }>(srv.baseUrl, '/api/profile', {
        method: 'PATCH',
        token,
        body: { reminderTime: '25:99' },
      });
      assert.equal(badProfile.status, 400);

      const patchProfile = await apiFetch<{
        authUser: { displayName: string };
        userState: {
          displayName: string;
          goal: string;
          weeklyFrequency: number;
          sessionMinutes: number;
          reminderTime: string;
          themeMode: string;
          onboardingCompleted: boolean;
        };
        notifications: Array<{ id: string; title: string }>;
      }>(srv.baseUrl, `/api/profile?dateKey=${today}`, {
        method: 'PATCH',
        token,
        body: {
          displayName: 'Minh Anh',
          goal: 'Tăng sức bền',
          weeklyFrequency: 5,
          sessionMinutes: 20,
          reminderEnabled: true,
          reminderTime: '06:45',
          mochiTipsEnabled: false,
          themeMode: 'dark',
          onboardingCompleted: true,
        },
      });
      assert.equal(patchProfile.status, 200);
      assert.equal(patchProfile.data.authUser.displayName, 'Minh Anh');
      assert.equal(patchProfile.data.userState.goal, 'Tăng sức bền');
      assert.equal(patchProfile.data.userState.weeklyFrequency, 5);
      assert.equal(patchProfile.data.userState.sessionMinutes, 20);
      assert.equal(patchProfile.data.userState.reminderTime, '06:45');
      assert.equal(patchProfile.data.userState.themeMode, 'dark');
      assert.equal(patchProfile.data.userState.onboardingCompleted, true);
      assert.equal(patchProfile.data.notifications.length, 2);

      // 5. Custom exercises: create, list, delete protection on built-in, delete own
      const createEx = await apiFetch<{
        exercise: { id: string; name: string; isCustom: boolean; groupLabel: string };
      }>(srv.baseUrl, '/api/exercises', {
        method: 'POST',
        token,
        body: {
          name: 'Plank tường nhẹ',
          group: 'core',
          sets: 2,
          repsLabel: '25 giây',
          restSeconds: 30,
          description: 'Chống hai cẳng tay lên tường giữ lưng thẳng.',
        },
      });
      assert.equal(createEx.status, 201);
      assert.equal(createEx.data.exercise.isCustom, true);
      assert.equal(createEx.data.exercise.groupLabel, 'Bụng & Lưng');
      const customExId = createEx.data.exercise.id;

      const listEx = await apiFetch<{ exercises: Array<{ id: string }> }>(
        srv.baseUrl,
        '/api/exercises',
        { token }
      );
      assert.equal(listEx.status, 200);
      assert.equal(listEx.data.exercises.length, 18);

      const delBuiltin = await apiFetch<{ error: string }>(
        srv.baseUrl,
        '/api/exercises/bodyweight-squat',
        { method: 'DELETE', token }
      );
      assert.equal(delBuiltin.status, 403);

      // Create & delete a disposable custom exercise
      const tempEx = await apiFetch<{ exercise: { id: string } }>(
        srv.baseUrl,
        '/api/exercises',
        {
          method: 'POST',
          token,
          body: {
            name: 'Xoay cổ tay nhẹ',
            group: 'stretch',
            sets: 1,
            repsLabel: '20 giây',
            restSeconds: 10,
            description: 'Thả lỏng cổ tay.',
          },
        }
      );
      assert.equal(tempEx.status, 201);
      const delCustom = await apiFetch<{ ok: boolean }>(
        srv.baseUrl,
        `/api/exercises/${tempEx.data.exercise.id}`,
        { method: 'DELETE', token }
      );
      assert.equal(delCustom.status, 200);
      assert.equal(delCustom.data.ok, true);

      // 6. Toggle favorites & daily exercise completions
      const favOn = await apiFetch<{ favoriteExerciseIds: string[] }>(
        srv.baseUrl,
        `/api/favorites/${customExId}/toggle`,
        { method: 'POST', token }
      );
      assert.deepEqual(favOn.data.favoriteExerciseIds, [customExId]);

      const todayToggle = await apiFetch<{ completedTodayIds: string[] }>(
        srv.baseUrl,
        '/api/today-exercises/warmup-joints/toggle',
        { method: 'POST', token, body: { dateKey: today } }
      );
      assert.deepEqual(todayToggle.data.completedTodayIds, ['warmup-joints']);

      // 7. Workout sessions + streak + milestones (7 days + 100 mins) + month filter + delete
      const days = [
        '2026-12-04',
        '2026-12-05',
        '2026-12-06',
        '2026-12-07',
        '2026-12-08',
        '2026-12-09',
        '2026-12-10',
      ];
      let latestSessionRes: {
        userState: {
          streakDays: number;
          totalMinutes: number;
          totalSessions: number;
          completedDates: string[];
          completedTodayIds: string[];
          lastWorkoutMood: string;
        };
        notifications: Array<{ title: string }>;
      } | null = null;

      for (const d of days) {
        const res = await apiFetch<{
          session: { id: string };
          userState: {
            streakDays: number;
            totalMinutes: number;
            totalSessions: number;
            completedDates: string[];
            completedTodayIds: string[];
            lastWorkoutMood: string;
          };
          notifications: Array<{ title: string }>;
        }>(srv.baseUrl, '/api/sessions', {
          method: 'POST',
          token,
          body: {
            workoutTitle: 'Tăng sức bền toàn thân',
            durationMinutes: 15,
            completedExercises: 4,
            totalExercises: 4,
            exerciseIds: ['warmup-joints', 'bodyweight-squat'],
            mood: 'Nhẹ nhàng',
            dateKey: d,
          },
        });
        assert.equal(res.status, 201);
        latestSessionRes = res.data;
      }

      assert.ok(latestSessionRes);
      assert.equal(latestSessionRes.userState.streakDays, 7);
      assert.equal(latestSessionRes.userState.totalSessions, 7);
      assert.equal(latestSessionRes.userState.totalMinutes, 105);
      assert.equal(latestSessionRes.userState.lastWorkoutMood, 'Nhẹ nhàng');
      assert.ok(latestSessionRes.userState.completedTodayIds.includes('bodyweight-squat'));

      const notifTitles = latestSessionRes.notifications.map((n) => n.title);
      assert.ok(notifTitles.includes('Hoàn thành buổi tập đầu tiên!'));
      assert.ok(notifTitles.includes('Mở khóa huy hiệu: Chuỗi 7 ngày bền bỉ!'));
      assert.ok(notifTitles.includes('Cột mốc mới: 100 phút vận động!'));

      // Create and delete an extra session in Nov 2026 to test month filter + DELETE
      const novSession = await apiFetch<{ session: { id: string } }>(
        srv.baseUrl,
        '/api/sessions',
        {
          method: 'POST',
          token,
          body: {
            workoutTitle: 'Thử nghiệm tháng 11',
            durationMinutes: 10,
            completedExercises: 2,
            totalExercises: 2,
            exerciseIds: ['warmup-joints'],
            mood: 'Vừa sức',
            dateKey: '2026-11-28',
          },
        }
      );
      assert.equal(novSession.status, 201);

      const decSessions = await apiFetch<{ sessions: Array<{ dateKey: string }> }>(
        srv.baseUrl,
        '/api/sessions?month=2026-12',
        { token }
      );
      assert.equal(decSessions.status, 200);
      assert.equal(decSessions.data.sessions.length, 7);

      const delNov = await apiFetch<{ ok: boolean; userState: { totalSessions: number } }>(
        srv.baseUrl,
        `/api/sessions/${novSession.data.session.id}?dateKey=${today}`,
        { method: 'DELETE', token }
      );
      assert.equal(delNov.status, 200);
      assert.equal(delNov.data.userState.totalSessions, 7);

      // 8. Notifications read / read-all / delete
      const notifList = await apiFetch<{
        notifications: Array<{ id: string }>;
        unreadNotificationIds: string[];
      }>(srv.baseUrl, '/api/notifications', { token });
      assert.equal(notifList.status, 200);
      assert.ok(notifList.data.unreadNotificationIds.length >= 4);

      const firstNotifId = notifList.data.notifications[0].id;
      const markOne = await apiFetch<{
        notification: { isRead: boolean };
        unreadNotificationIds: string[];
      }>(srv.baseUrl, `/api/notifications/${firstNotifId}/read`, {
        method: 'PATCH',
        token,
      });
      assert.equal(markOne.status, 200);
      assert.equal(markOne.data.notification.isRead, true);
      assert.equal(markOne.data.unreadNotificationIds.includes(firstNotifId), false);

      const markAll = await apiFetch<{ unreadNotificationIds: string[] }>(
        srv.baseUrl,
        '/api/notifications/read-all',
        { method: 'POST', token }
      );
      assert.deepEqual(markAll.data.unreadNotificationIds, []);

      const lastNotifId = notifList.data.notifications[notifList.data.notifications.length - 1].id;
      const delNotif = await apiFetch<{ ok: boolean }>(
        srv.baseUrl,
        `/api/notifications/${lastNotifId}`,
        { method: 'DELETE', token }
      );
      assert.equal(delNotif.status, 200);

      // 9. Mochi chat + history + clear
      const chatRes = await apiFetch<{
        userMessage: { id: string; role: string; text: string };
        mochiMessage: { id: string; role: string; text: string };
        reply: string;
        aiMode: string;
      }>(srv.baseUrl, '/api/mochi-chat', {
        method: 'POST',
        token,
        body: { message: 'Squat bị mỏi đầu gối thì sửa sao ạ?' },
      });
      assert.equal(chatRes.status, 200);
      assert.equal(chatRes.data.aiMode, 'local-coach');
      assert.match(chatRes.data.reply, /Squat|gối|hông/i);

      const chatHistory = await apiFetch<{ messages: Array<{ id: string; role: string }> }>(
        srv.baseUrl,
        '/api/chat/messages',
        { token }
      );
      assert.equal(chatHistory.status, 200);
      assert.equal(chatHistory.data.messages.length, 3); // welcome + user + mochi

      // 10. Upgrade guest -> registered user (in-place preserving all data!)
      const reg = await apiFetch<{
        sessionToken: string;
        authUser: { id: string; email: string; isGuest: boolean; displayName: string };
        userState: { streakDays: number; totalMinutes: number; favoriteExerciseIds: string[] };
      }>(srv.baseUrl, `/api/auth/register?dateKey=${today}`, {
        method: 'POST',
        token,
        body: {
          email: 'MinhAnh@example.com',
          password: 'password123',
        },
      });
      assert.equal(reg.status, 201);
      assert.equal(reg.data.authUser.id, boot.data.authUser.id);
      assert.equal(reg.data.authUser.isGuest, false);
      assert.equal(reg.data.authUser.email, 'minhanh@example.com');
      assert.equal(reg.data.userState.streakDays, 7);
      assert.equal(reg.data.userState.totalMinutes, 105);
      assert.deepEqual(reg.data.userState.favoriteExerciseIds, [customExId]);
      const registeredToken = reg.data.sessionToken;

      // Duplicate email returns 409
      const dupReg = await apiFetch<{ error: string }>(srv.baseUrl, '/api/auth/register', {
        method: 'POST',
        body: { email: 'minhanh@example.com', password: 'password123' },
      });
      assert.equal(dupReg.status, 409);

      // Logout invalidates token
      const logoutRes = await apiFetch<{ ok: boolean }>(srv.baseUrl, '/api/auth/logout', {
        method: 'POST',
        token: registeredToken,
      });
      assert.equal(logoutRes.status, 200);
      const afterLogout = await apiFetch<{ error: string }>(srv.baseUrl, '/api/notifications', {
        token: registeredToken,
      });
      assert.equal(afterLogout.status, 401);

      // Close server and SQLite DB completely!
      await srv.close();

      // 11. Reopen server against the SAME SQLite file and verify all data survived!
      srv = await startTestServer(dbPath);

      const badLogin = await apiFetch<{ error: string }>(srv.baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'minhanh@example.com', password: 'wrongpassword' },
      });
      assert.equal(badLogin.status, 401);

      const login = await apiFetch<{
        sessionToken: string;
        authUser: { id: string; email: string; displayName: string; isGuest: boolean };
        userState: {
          displayName: string;
          goal: string;
          reminderTime: string;
          themeMode: string;
          streakDays: number;
          totalMinutes: number;
          totalSessions: number;
          favoriteExerciseIds: string[];
        };
        exercises: Array<{ id: string; isCustom: boolean }>;
        sessions: Array<{ id: string }>;
        chatMessages: Array<{ text: string }>;
      }>(srv.baseUrl, `/api/auth/login?dateKey=${today}`, {
        method: 'POST',
        body: { email: 'minhanh@example.com', password: 'password123' },
      });
      assert.equal(login.status, 200);
      assert.equal(login.data.authUser.id, boot.data.authUser.id);
      assert.equal(login.data.authUser.isGuest, false);
      assert.equal(login.data.userState.displayName, 'Minh Anh');
      assert.equal(login.data.userState.goal, 'Tăng sức bền');
      assert.equal(login.data.userState.reminderTime, '06:45');
      assert.equal(login.data.userState.themeMode, 'dark');
      assert.equal(login.data.userState.streakDays, 7);
      assert.equal(login.data.userState.totalMinutes, 105);
      assert.equal(login.data.userState.totalSessions, 7);
      assert.deepEqual(login.data.userState.favoriteExerciseIds, [customExId]);
      assert.ok(login.data.exercises.some((e) => e.id === customExId && e.isCustom));
      assert.equal(login.data.sessions.length, 7);
      assert.equal(login.data.chatMessages.length, 3);

      const reopenToken = login.data.sessionToken;

      // Clear chat messages
      const clearedChat = await apiFetch<{ messages: Array<{ role: string }> }>(
        srv.baseUrl,
        '/api/chat/messages',
        { method: 'DELETE', token: reopenToken }
      );
      assert.equal(clearedChat.status, 200);
      assert.equal(clearedChat.data.messages.length, 1);
      assert.equal(clearedChat.data.messages[0].role, 'mochi');

      // 12. Reset journey
      const resetRes = await apiFetch<{
        userState: {
          onboardingCompleted: boolean;
          streakDays: number;
          totalMinutes: number;
          totalSessions: number;
          completedDates: string[];
          completedTodayIds: string[];
        };
        sessions: unknown[];
        notifications: Array<{ title: string }>;
      }>(srv.baseUrl, `/api/profile/reset?dateKey=${today}`, {
        method: 'POST',
        token: reopenToken,
      });
      assert.equal(resetRes.status, 200);
      assert.equal(resetRes.data.userState.onboardingCompleted, false);
      assert.equal(resetRes.data.userState.streakDays, 0);
      assert.equal(resetRes.data.userState.totalMinutes, 0);
      assert.equal(resetRes.data.userState.totalSessions, 0);
      assert.deepEqual(resetRes.data.userState.completedDates, []);
      assert.deepEqual(resetRes.data.userState.completedTodayIds, []);
      assert.equal(resetRes.data.sessions.length, 0);
      assert.equal(resetRes.data.notifications.length, 1);
      assert.match(resetRes.data.notifications[0].title, /làm mới/i);
    } finally {
      await srv.close();
    }
  });
});

function withEnv<T>(
  overrides: Record<string, string | undefined>,
  fn: () => Promise<T> | T
): Promise<T> {
  const previous = new Map<string, string | undefined>();
  for (const [key, value] of Object.entries(overrides)) {
    previous.set(key, process.env[key]);
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const [key, prevValue] of previous.entries()) {
        if (prevValue === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = prevValue;
        }
      }
    });
}

describe('Environment configuration, async fallback, and CORS', () => {
  test('getConfiguredMongoUri rejects empty/placeholder values and accepts valid mongodb URIs', async () => {
    await withEnv({ MONGODB_URI: undefined, MONGO_URL: undefined }, () => {
      assert.equal(getConfiguredMongoUri(), null);
    });

    const invalidCandidates = [
      '',
      '   ',
      'https://cluster.mongodb.net/sakuragym',
      'mongodb://',
      'mongodb+srv://user:pass@cluster.mongodb.net/sakuragym',
      'mongodb+srv://<user>:<password>@<cluster>/sakuragym',
      'mongodb://placeholder:27017/sakuragym',
      'mongodb://localhost:27017/...',
    ];

    for (const candidate of invalidCandidates) {
      await withEnv({ MONGODB_URI: candidate, MONGO_URL: undefined }, () => {
        assert.equal(getConfiguredMongoUri(), null, `Expected rejection for ${candidate}`);
      });
    }

    await withEnv(
      { MONGODB_URI: '  mongodb://127.0.0.1:27017/sakuragym  ', MONGO_URL: undefined },
      () => {
        assert.equal(getConfiguredMongoUri(), 'mongodb://127.0.0.1:27017/sakuragym');
      }
    );

    await withEnv(
      {
        MONGODB_URI: '',
        MONGO_URL: 'mongodb+srv://sakuraapp:SecretPass123@cluster0.xyz99.mongodb.net/sakuragym',
      },
      () => {
        assert.equal(
          getConfiguredMongoUri(),
          'mongodb+srv://sakuraapp:SecretPass123@cluster0.xyz99.mongodb.net/sakuragym'
        );
      }
    );
  });

  test('getConfiguredGeminiKey and getConfiguredGeminiBaseUrl validate/reject placeholders and accept valid values', async () => {
    const invalidKeys = ['', '   ', 'short', 'MY_GEMINI_API_KEY', 'YOUR_API_KEY', 'placeholder', '<GEMINI_API_KEY>'];
    for (const key of invalidKeys) {
      await withEnv({ GEMINI_API_KEY: key }, () => {
        assert.equal(getConfiguredGeminiKey(), null, `Expected key rejection for ${key}`);
        assert.equal(isGeminiConfigured(), false);
        assert.equal(getAiMode(), 'local-coach');
      });
    }

    await withEnv({ GEMINI_API_KEY: '  AIzaSyValidSakuraTestKey1234567890  ' }, () => {
      assert.equal(getConfiguredGeminiKey(), 'AIzaSyValidSakuraTestKey1234567890');
      assert.equal(isGeminiConfigured(), true);
      assert.equal(getAiMode(), 'gemini');
    });

    const invalidUrls = [
      '',
      '   ',
      'ftp://proxy.internal/v1',
      'gemini-proxy.internal/v1',
      'https://example.com/v1',
      'https://your_api_proxy.internal/v1',
      'https://<proxy-host>/v1',
    ];
    for (const url of invalidUrls) {
      await withEnv({ GEMINI_BASE_URL: url, GEMINI_API_URL: undefined }, () => {
        assert.equal(getConfiguredGeminiBaseUrl(), null, `Expected baseUrl rejection for ${url}`);
      });
    }

    await withEnv(
      { GEMINI_BASE_URL: '  https://gemini-proxy.sakuragym.dev/v1/  ', GEMINI_API_URL: undefined },
      () => {
        assert.equal(getConfiguredGeminiBaseUrl(), 'https://gemini-proxy.sakuragym.dev/v1');
      }
    );

    await withEnv(
      { GEMINI_BASE_URL: '', GEMINI_API_URL: 'http://127.0.0.1:4000/' },
      () => {
        assert.equal(getConfiguredGeminiBaseUrl(), 'http://127.0.0.1:4000');
      }
    );
  });

  test('createAppAsync falls back to SQLite when MONGODB_URI is unset/placeholder and serves CORS headers for sakuragym://app', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sakuragym-async-test-'));
    const asyncDbPath = path.join(tmpDir, 'async-fallback.db');

    await withEnv(
      {
        MONGODB_URI: 'mongodb+srv://<user>:<password>@<cluster>/sakuragym',
        MONGO_URL: undefined,
        GEMINI_API_KEY: 'MY_GEMINI_API_KEY',
      },
      async () => {
        const instance = await createAppAsync({ dbPath: asyncDbPath });
        assert.equal(instance.store.dbType, 'sqlite');

        const server = http.createServer(instance.app);
        await new Promise<void>((resolve) => {
          server.listen(0, '127.0.0.1', () => resolve());
        });

        try {
          const addr = server.address();
          if (!addr || typeof addr === 'string') {
            throw new Error('Expected TCP address');
          }
          const baseUrl = `http://127.0.0.1:${addr.port}`;

          const preflight = await fetch(`${baseUrl}/api/health`, {
            method: 'OPTIONS',
            headers: {
              Origin: 'sakuragym://app',
              'Access-Control-Request-Method': 'GET',
              'Access-Control-Request-Headers': 'Content-Type, Authorization',
            },
          });
          assert.equal(preflight.status, 204);
          assert.equal(preflight.headers.get('access-control-allow-origin'), 'sakuragym://app');
          assert.equal(preflight.headers.get('access-control-allow-credentials'), 'true');
          assert.match(preflight.headers.get('access-control-allow-methods') ?? '', /\bGET\b/);
          assert.match(preflight.headers.get('access-control-allow-headers') ?? '', /Authorization/i);

          const health = await fetch(`${baseUrl}/api/health`, {
            method: 'GET',
            headers: {
              Origin: 'sakuragym://app',
            },
          });
          assert.equal(health.status, 200);
          assert.equal(health.headers.get('access-control-allow-origin'), 'sakuragym://app');
          assert.equal(health.headers.get('access-control-allow-credentials'), 'true');

          const body = (await health.json()) as {
            ok: boolean;
            db: string;
            aiConfigured: boolean;
            aiMode: string;
          };
          assert.deepEqual(body, {
            ok: true,
            db: 'sqlite',
            aiConfigured: false,
            aiMode: 'local-coach',
          });
        } finally {
          await new Promise<void>((resolve, reject) => {
            server.close((err) => (err ? reject(err) : resolve()));
          });
          await instance.close();
          fs.rmSync(tmpDir, { recursive: true, force: true });
        }
      }
    );
  });

  test('CORS rejects disallowed origins on OPTIONS preflight and omits credential headers on GET', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sakuragym-cors-test-'));
    const srv = await startTestServer(path.join(tmpDir, 'cors.db'));
    try {
      const preflight = await fetch(`${srv.baseUrl}/api/health`, {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://evil.attacker',
          'Access-Control-Request-Method': 'POST',
        },
      });
      assert.equal(preflight.status, 403);
      assert.equal(preflight.headers.get('access-control-allow-origin'), null);
      assert.equal(preflight.headers.get('access-control-allow-credentials'), null);

      const getRes = await fetch(`${srv.baseUrl}/api/health`, {
        method: 'GET',
        headers: {
          Origin: 'https://evil.attacker',
        },
      });
      assert.equal(getRes.status, 200);
      assert.equal(getRes.headers.get('access-control-allow-origin'), null);
      assert.equal(getRes.headers.get('access-control-allow-credentials'), null);
    } finally {
      await srv.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('server BUILTIN_EXERCISES stays identical to frontend EXERCISES', () => {
    assert.deepEqual(BUILTIN_EXERCISES, EXERCISES);
  });

  test('POST /api/exercises rejects sets exceeding CUSTOM_EXERCISE_LIMITS.maxSets', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sakuragym-ex-limit-test-'));
    const srv = await startTestServer(path.join(tmpDir, 'limits.db'));
    try {
      const boot = await apiFetch<{ sessionToken: string }>(srv.baseUrl, '/api/bootstrap');
      assert.equal(boot.status, 200);

      const res = await apiFetch<{ error: string }>(srv.baseUrl, '/api/exercises', {
        method: 'POST',
        token: boot.data.sessionToken,
        body: {
          name: 'Bài tập kiểm tra',
          group: 'core',
          sets: 11,
          repsLabel: '10 lần',
          restSeconds: 30,
          description: 'Mô tả bài tập hợp lệ để kiểm tra giới hạn số hiệp.',
        },
      });
      assert.equal(res.status, 400);
      assert.match(res.data.error, /1 đến 10/);
    } finally {
      await srv.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
