import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getStandaloneGeminiBaseUrl,
  getStandaloneGeminiKey,
  getStoredSessionToken,
  isStandaloneGeminiConfigured,
  localBackend,
  setLocalBackendStorage,
  setStoredSessionToken,
  type StorageLike,
} from './localBackend';
import { api, getStorageMode } from './api';

function createPersistentMockStorage(backing: Map<string, string> = new Map()): StorageLike {
  return {
    getItem(key: string) {
      return backing.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      backing.set(key, value);
    },
    removeItem(key: string) {
      backing.delete(key);
    },
  };
}

test('localBackend full workflow & persistence across simulated iOS app restarts', async () => {
  const diskBacking = new Map<string, string>();
  setLocalBackendStorage(createPersistentMockStorage(diskBacking));

  try {
    // 1. Fresh bootstrap creates guest user with 17 exercises and 0 stats
    const boot1 = await localBackend.bootstrap('2026-12-11');
    assert.equal(boot1.authUser.isGuest, true);
    assert.equal(boot1.exercises.length, 17);
    assert.equal(boot1.userState.streakDays, 0);
    assert.equal(boot1.userState.totalSessions, 0);
    assert.equal(boot1.userState.totalMinutes, 0);
    assert.equal(boot1.aiMode, 'local-coach');
    assert.equal(boot1.aiConfigured, false);
    assert.ok(boot1.notifications.length >= 1);
    assert.ok(boot1.chatMessages.length >= 1);

    // 2. Onboarding & profile update
    const profileRes = await localBackend.updateProfile({
      displayName: 'Minh Anh',
      goal: 'Tăng sức bền',
      weeklyFrequency: 5,
      sessionMinutes: 20,
      themeMode: 'dark',
      onboardingCompleted: true,
    });
    assert.equal(profileRes.userState.displayName, 'Minh Anh');
    assert.equal(profileRes.userState.goal, 'Tăng sức bền');
    assert.equal(profileRes.userState.themeMode, 'dark');
    assert.equal(profileRes.userState.onboardingCompleted, true);

    // 3. Create custom exercise & favorite it
    const createdEx = await localBackend.createExercise({
      name: 'Nâng gối chậm trên thảm',
      group: 'core',
      sets: 2,
      repsLabel: '12 lần',
      restSeconds: 30,
      description: 'Nâng gối nhẹ nhàng để kích hoạt cơ bụng dưới.',
      mochiTip: 'Giữ lưng áp nhẹ xuống thảm nhé!',
    });
    assert.equal(createdEx.exercise.isCustom, true);

    const favRes = await localBackend.toggleFavorite(createdEx.exercise.id);
    assert.deepEqual(favRes.favoriteExerciseIds, [createdEx.exercise.id]);

    // 4. Toggle today exercise & record a workout session
    const todayToggle = await localBackend.toggleTodayExercise('warmup-joints', '2026-12-11');
    assert.deepEqual(todayToggle.completedTodayIds, ['warmup-joints']);

    const sessRes = await localBackend.createSession({
      workoutTitle: 'Toàn thân tăng sức bền',
      durationMinutes: 22,
      completedExercises: 5,
      totalExercises: 5,
      exerciseIds: ['warmup-joints', 'bodyweight-squat', 'wall-pushup', 'bird-dog', 'hamstring-stretch'],
      mood: 'Vừa sức',
      dateKey: '2026-12-11',
    });
    assert.equal(sessRes.userState.streakDays, 1);
    assert.equal(sessRes.userState.totalSessions, 1);
    assert.equal(sessRes.userState.totalMinutes, 22);
    assert.ok(
      sessRes.notifications.some((n) => n.title.includes('buổi tập đầu tiên'))
    );

    // 5. Chat with Mochi Coach
    const chatRes = await localBackend.sendChatMessage('Gợi ý bài tập 10 phút nhẹ nhàng');
    assert.equal(chatRes.aiMode, 'local-coach');
    assert.ok(chatRes.reply.includes('Minh Anh'));
    assert.ok(chatRes.reply.includes('Tăng sức bền'));

    // 6. Upgrade guest to registered account preserving all data
    const regRes = await localBackend.register('minhanh@example.com', 'sakura123', 'Minh Anh');
    assert.equal(regRes.authUser.isGuest, false);
    assert.equal(regRes.authUser.email, 'minhanh@example.com');
    assert.equal(regRes.userState.totalSessions, 1);
    assert.equal(regRes.sessions.length, 1);
    assert.ok(regRes.exercises.some((e) => e.id === createdEx.exercise.id));

    // 7. Simulate full iOS app restart (new Storage wrapper reading same persisted diskBacking)
    setLocalBackendStorage(createPersistentMockStorage(diskBacking));
    const rebooted = await localBackend.bootstrap('2026-12-11');
    assert.equal(rebooted.authUser.email, 'minhanh@example.com');
    assert.equal(rebooted.userState.displayName, 'Minh Anh');
    assert.equal(rebooted.userState.themeMode, 'dark');
    assert.equal(rebooted.userState.streakDays, 1);
    assert.equal(rebooted.userState.totalMinutes, 22);
    assert.deepEqual(rebooted.userState.favoriteExerciseIds, [createdEx.exercise.id]);
    assert.equal(rebooted.sessions.length, 1);
    assert.ok(rebooted.chatMessages.some((m) => m.text.includes('Gợi ý bài tập 10 phút')));

    // 8. Logout switches to fresh guest; login restores registered account
    await localBackend.logout();
    const afterLogout = await localBackend.bootstrap('2026-12-11');
    assert.equal(afterLogout.authUser.isGuest, true);
    assert.equal(afterLogout.userState.totalSessions, 0);

    const loggedIn = await localBackend.login('minhanh@example.com', 'sakura123');
    assert.equal(loggedIn.authUser.isGuest, false);
    assert.equal(loggedIn.userState.totalSessions, 1);
    assert.equal(loggedIn.sessions.length, 1);

    // 9. Notifications, clear chat, delete custom exercise & session, and reset journey
    await localBackend.markAllNotificationsRead();
    const afterReadAll = await localBackend.bootstrap('2026-12-11');
    assert.equal(afterReadAll.userState.unreadNotificationIds.length, 0);

    const clearedChat = await localBackend.clearChatMessages();
    assert.equal(clearedChat.messages.length, 1);

    await localBackend.deleteExercise(createdEx.exercise.id);
    const delSess = await localBackend.deleteSession(sessRes.session.id);
    assert.equal(delSess.userState.totalSessions, 0);
    assert.equal(delSess.userState.totalMinutes, 0);

    const resetRes = await localBackend.resetJourney();
    assert.equal(resetRes.userState.onboardingCompleted, false);
    assert.deepEqual(resetRes.sessions, []);
  } finally {
    setLocalBackendStorage(null);
  }
});

test('api automatically uses localBackend inside sakuragym:// iOS runtime without calling fetch', async () => {
  const diskBacking = new Map<string, string>();
  const mockStorage = createPersistentMockStorage(diskBacking);
  setLocalBackendStorage(mockStorage);

  const originalWindow = (globalThis as Record<string, unknown>).window;
  const originalFetch = globalThis.fetch;

  let fetchCalled = false;
  (globalThis as Record<string, unknown>).window = {
    location: { protocol: 'sakuragym:' },
    localStorage: mockStorage,
  };
  globalThis.fetch = (async () => {
    fetchCalled = true;
    throw new Error('fetch should not be called in standalone sakuragym:// mode');
  }) as typeof fetch;

  try {
    const boot = await api.bootstrap('2026-12-11');
    assert.equal(fetchCalled, false);
    assert.equal(getStorageMode(), 'device');
    assert.equal(boot.exercises.length, 17);

    const chat = await api.sendChatMessage('Sửa tư thế Squat');
    assert.equal(fetchCalled, false);
    assert.equal(chat.aiMode, 'local-coach');
    assert.ok(chat.reply.includes('Squat'));
  } finally {
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = originalWindow;
    }
    setLocalBackendStorage(null);
  }
});

test('isStandaloneGeminiConfigured rejects placeholders and accepts valid geminiApiKey or geminiBaseUrl', () => {
  const originalWindow = (globalThis as Record<string, unknown>).window;

  try {
    delete (globalThis as Record<string, unknown>).window;
    assert.equal(isStandaloneGeminiConfigured(), false);
    assert.equal(getStandaloneGeminiKey(), null);
    assert.equal(getStandaloneGeminiBaseUrl(), null);

    const invalidConfigs = [
      { geminiApiKey: 'MY_GEMINI_API_KEY' },
      { geminiApiKey: '<YOUR_GEMINI_API_KEY>' },
      { geminiApiKey: 'my_placeholder_key_12345' },
      { geminiApiKey: 'short-key' },
      { geminiBaseUrl: 'ftp://proxy.sakuragym.app' },
      { geminiBaseUrl: 'https://example.com/gemini' },
      { geminiBaseUrl: 'https://placeholder.sakuragym.app' },
      { geminiBaseUrl: 'https://<my-proxy>/v1' },
      { geminiBaseUrl: 'not-a-valid-url' },
    ];

    for (const cfg of invalidConfigs) {
      (globalThis as Record<string, unknown>).window = {
        __SAKURAGYM_CONFIG__: cfg,
      };
      assert.equal(isStandaloneGeminiConfigured(), false);
      assert.equal(getStandaloneGeminiKey(), null);
      assert.equal(getStandaloneGeminiBaseUrl(), null);
    }

    (globalThis as Record<string, unknown>).window = {
      __SAKURAGYM_CONFIG__: {
        geminiApiKey: 'AIzaSyD-TestValidGeminiKey123456',
      },
    };
    assert.equal(isStandaloneGeminiConfigured(), true);
    assert.equal(getStandaloneGeminiKey(), 'AIzaSyD-TestValidGeminiKey123456');
    assert.equal(getStandaloneGeminiBaseUrl(), null);

    (globalThis as Record<string, unknown>).window = {
      __SAKURAGYM_CONFIG__: {
        geminiBaseUrl: 'https://gemini-proxy.sakuragym.app/',
      },
    };
    assert.equal(isStandaloneGeminiConfigured(), true);
    assert.equal(getStandaloneGeminiKey(), null);
    assert.equal(getStandaloneGeminiBaseUrl(), 'https://gemini-proxy.sakuragym.app');
  } finally {
    if (originalWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = originalWindow;
    }
  }
});

test('localBackend.bootstrap and sendChatMessage call Gemini REST API when configured', async () => {
  const diskBacking = new Map<string, string>();
  const mockStorage = createPersistentMockStorage(diskBacking);
  setLocalBackendStorage(mockStorage);

  const originalWindow = (globalThis as Record<string, unknown>).window;
  const originalFetch = globalThis.fetch;

  const fetchCalls: Array<{ url: string; init?: RequestInit }> = [];
  (globalThis as Record<string, unknown>).window = {
    location: { protocol: 'sakuragym:' },
    localStorage: mockStorage,
    __SAKURAGYM_CONFIG__: {
      geminiApiKey: 'AIzaSyD-TestValidGeminiKey123456',
      geminiBaseUrl: 'https://gemini-proxy.sakuragym.app/',
      geminiModel: 'gemini-2.5-flash',
    },
  };
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    fetchCalls.push({ url: String(input), init });
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                { text: 'Meo meo! ' },
                { text: 'Bạn giữ lưng thẳng và hạ hông chậm rãi khi tập Squat nhé.' },
              ],
            },
          },
        ],
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }) as typeof fetch;

  try {
    const boot = await localBackend.bootstrap('2026-12-11');
    assert.equal(boot.aiMode, 'gemini');
    assert.equal(boot.aiConfigured, true);

    const chat = await localBackend.sendChatMessage('Hướng dẫn mình tập Squat an toàn');
    assert.equal(fetchCalls.length, 1);

    const call = fetchCalls[0];
    assert.equal(
      call.url,
      'https://gemini-proxy.sakuragym.app/v1beta/models/gemini-2.5-flash:generateContent?key=AIzaSyD-TestValidGeminiKey123456'
    );
    assert.equal(call.init?.method, 'POST');
    assert.equal((call.init?.headers as Record<string, string>)?.['Content-Type'], 'application/json');

    const payload = JSON.parse(String(call.init?.body)) as {
      systemInstruction: { parts: Array<{ text: string }> };
      contents: Array<{ role: string; parts: Array<{ text: string }> }>;
    };
    assert.ok(payload.systemInstruction.parts[0].text.includes('Mochi'));
    assert.ok(payload.systemInstruction.parts[0].text.includes('Linh'));
    assert.ok(payload.contents.length >= 2);
    assert.equal(payload.contents[0].role, 'model');
    assert.deepEqual(payload.contents[payload.contents.length - 1], {
      role: 'user',
      parts: [{ text: 'Hướng dẫn mình tập Squat an toàn' }],
    });

    assert.equal(chat.aiMode, 'gemini');
    assert.equal(chat.reply, 'Meo meo! Bạn giữ lưng thẳng và hạ hông chậm rãi khi tập Squat nhé.');
    assert.equal(chat.mochiMessage.text, chat.reply);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = originalWindow;
    }
    setLocalBackendStorage(null);
  }
});

test('localBackend.sendChatMessage falls back to local-coach when Gemini fetch fails or returns non-OK', async () => {
  const diskBacking = new Map<string, string>();
  const mockStorage = createPersistentMockStorage(diskBacking);
  setLocalBackendStorage(mockStorage);

  const originalWindow = (globalThis as Record<string, unknown>).window;
  const originalFetch = globalThis.fetch;
  const originalWarn = console.warn;

  let mode: 'non-ok' | 'reject' = 'non-ok';
  const warnCalls: unknown[][] = [];

  (globalThis as Record<string, unknown>).window = {
    location: { protocol: 'sakuragym:' },
    localStorage: mockStorage,
    __SAKURAGYM_CONFIG__: {
      geminiApiKey: 'AIzaSyD-TestValidGeminiKey123456',
    },
  };
  console.warn = (...args: unknown[]) => {
    warnCalls.push(args);
  };
  globalThis.fetch = (async () => {
    if (mode === 'non-ok') {
      return new Response('Upstream error', { status: 503 });
    }
    throw new Error('Network offline');
  }) as typeof fetch;

  try {
    const boot = await localBackend.bootstrap('2026-12-11');
    assert.equal(boot.aiMode, 'gemini');
    assert.equal(boot.aiConfigured, true);

    mode = 'non-ok';
    const nonOkRes = await localBackend.sendChatMessage('Sửa tư thế Squat');
    assert.equal(nonOkRes.aiMode, 'local-coach');
    assert.ok(nonOkRes.reply.includes('Squat'));

    mode = 'reject';
    const rejectRes = await localBackend.sendChatMessage('Gợi ý bài tập 10 phút');
    assert.equal(rejectRes.aiMode, 'local-coach');
    assert.ok(rejectRes.reply.includes('Mochi'));

    assert.equal(warnCalls.length, 2);
  } finally {
    console.warn = originalWarn;
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = originalWindow;
    }
    setLocalBackendStorage(null);
  }
});

test('localBackend.createExercise enforces CUSTOM_EXERCISE_LIMITS parity', async () => {
  const diskBacking = new Map<string, string>();
  setLocalBackendStorage(createPersistentMockStorage(diskBacking));

  try {
    await localBackend.bootstrap('2026-12-11');
    await assert.rejects(
      () =>
        localBackend.createExercise({
          name: 'Bài tập kiểm tra',
          group: 'core',
          sets: 11,
          repsLabel: '10 lần',
          restSeconds: 30,
          description: 'Mô tả bài tập hợp lệ để kiểm tra giới hạn số hiệp.',
        }),
      /1 đến 10/
    );
  } finally {
    setLocalBackendStorage(null);
  }
});

test('api.bootstrap rethrows HTTP 500 instead of switching to device fallback mode', async () => {
  const diskBacking = new Map<string, string>();
  setLocalBackendStorage(createPersistentMockStorage(diskBacking));

  const originalWindow = (globalThis as Record<string, unknown>).window;
  const originalFetch = globalThis.fetch;

  (globalThis as Record<string, unknown>).window = {
    location: { protocol: 'http:' },
    localStorage: createPersistentMockStorage(diskBacking),
    __SAKURAGYM_CONFIG__: {
      apiBaseUrl: 'https://api.sakuragym.test',
    },
  };

  let mode: 'ok' | 'fail500' = 'ok';
  globalThis.fetch = (async () => {
    if (mode === 'ok') {
      return new Response(
        JSON.stringify({
          authUser: { id: 'u1', email: null, isGuest: true, displayName: 'Tester', createdAt: '2026-12-11T00:00:00.000Z' },
          userState: {},
          exercises: [],
          sessions: [],
          notifications: [],
          chatMessages: [],
          aiConfigured: false,
          aiMode: 'local-coach',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }
    return new Response(JSON.stringify({ error: 'Database unavailable' }), {
      status: 500,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;

  try {
    await api.bootstrap('2026-12-11');
    assert.equal(getStorageMode(), 'server');

    mode = 'fail500';
    await assert.rejects(() => api.bootstrap('2026-12-11'), /Database unavailable/);
    assert.equal(getStorageMode(), 'server');
  } finally {
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = originalWindow;
    }
    setLocalBackendStorage(null);
  }
});

test('localBackend.sendChatMessage preserves concurrent writes and drops reply if session changes during Gemini fetch', async () => {
  const diskBacking = new Map<string, string>();
  const mockStorage = createPersistentMockStorage(diskBacking);
  setLocalBackendStorage(mockStorage);

  const originalWindow = (globalThis as Record<string, unknown>).window;
  const originalFetch = globalThis.fetch;

  (globalThis as Record<string, unknown>).window = {
    location: { protocol: 'sakuragym:' },
    localStorage: mockStorage,
    __SAKURAGYM_CONFIG__: {
      geminiApiKey: 'AIzaSyD-TestValidGeminiKey123456',
    },
  };

  let scenario: 'favorite' | 'logout' = 'favorite';
  globalThis.fetch = (async () => {
    if (scenario === 'favorite') {
      await localBackend.toggleFavorite('bodyweight-squat');
    } else {
      await localBackend.logout();
    }
    return new Response(
      JSON.stringify({
        candidates: [{ content: { parts: [{ text: 'Phản hồi sau khi cập nhật' }] } }],
      }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    );
  }) as typeof fetch;

  try {
    await localBackend.bootstrap('2026-12-11');

    scenario = 'favorite';
    const chatRes = await localBackend.sendChatMessage('Mochi ơi!');
    assert.equal(chatRes.reply, 'Phản hồi sau khi cập nhật');

    const afterFav = await localBackend.bootstrap('2026-12-11');
    assert.ok(afterFav.userState.favoriteExerciseIds.includes('bodyweight-squat'));
    assert.ok(afterFav.chatMessages.some((m) => m.text === 'Mochi ơi!'));
    assert.ok(afterFav.chatMessages.some((m) => m.text === 'Phản hồi sau khi cập nhật'));

    scenario = 'logout';
    const firstUserId = afterFav.authUser.id;
    await localBackend.sendChatMessage('Tin nhắn trước khi đăng xuất');

    const afterLogout = await localBackend.bootstrap('2026-12-11');
    assert.notEqual(afterLogout.authUser.id, firstUserId);
    assert.ok(!afterLogout.chatMessages.some((m) => m.text === 'Tin nhắn trước khi đăng xuất'));
    assert.ok(!afterLogout.chatMessages.some((m) => m.text === 'Phản hồi sau khi cập nhật'));
  } finally {
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = originalWindow;
    }
    setLocalBackendStorage(null);
  }
});

test('api.bootstrap with allowDeviceFallback: false preserves server mode when offline', async () => {
  const diskBacking = new Map<string, string>();
  setLocalBackendStorage(createPersistentMockStorage(diskBacking));

  const originalWindow = (globalThis as Record<string, unknown>).window;
  const originalFetch = globalThis.fetch;

  (globalThis as Record<string, unknown>).window = {
    location: { protocol: 'http:' },
    localStorage: createPersistentMockStorage(diskBacking),
    __SAKURAGYM_CONFIG__: {
      apiBaseUrl: 'https://api.sakuragym.test',
    },
  };

  let online = true;
  globalThis.fetch = (async () => {
    if (online) {
      return new Response(
        JSON.stringify({
          authUser: { id: 'u1', email: null, isGuest: true, displayName: 'Tester', createdAt: '2026-12-11T00:00:00.000Z' },
          userState: {},
          exercises: [],
          sessions: [],
          notifications: [],
          chatMessages: [],
          aiConfigured: false,
          aiMode: 'local-coach',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }
    throw new TypeError('NetworkError when attempting to fetch resource.');
  }) as typeof fetch;

  try {
    await api.bootstrap('2026-12-11');
    assert.equal(getStorageMode(), 'server');

    online = false;
    await assert.rejects(
      () => api.bootstrap('2026-12-12', { allowDeviceFallback: false }),
      /Không thể kết nối tới máy chủ/
    );
    assert.equal(getStorageMode(), 'server');
  } finally {
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = originalWindow;
    }
    setLocalBackendStorage(null);
  }
});

test('api.logout preserves local sessionToken on server failure and clears it on success', async () => {
  const diskBacking = new Map<string, string>();
  const mockStorage = createPersistentMockStorage(diskBacking);
  setLocalBackendStorage(mockStorage);

  const originalWindow = (globalThis as Record<string, unknown>).window;
  const originalFetch = globalThis.fetch;

  (globalThis as Record<string, unknown>).window = {
    location: { protocol: 'http:' },
    localStorage: mockStorage,
    __SAKURAGYM_CONFIG__: {
      apiBaseUrl: 'https://api.sakuragym.test',
    },
  };

  let shouldFail = false;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url.includes('/api/bootstrap')) {
      return new Response(
        JSON.stringify({
          sessionToken: 'tok_keep_123',
          authUser: { id: 'u1', email: 'u1@example.com', isGuest: false, displayName: 'Lan', createdAt: '2026-12-11T00:00:00.000Z' },
          userState: {},
          exercises: [],
          sessions: [],
          notifications: [],
          chatMessages: [],
          aiConfigured: false,
          aiMode: 'local-coach',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }
    if (shouldFail) {
      return new Response(JSON.stringify({ error: 'Server error' }), {
        status: 500,
        headers: { 'content-type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;

  try {
    await api.bootstrap('2026-12-11');
    assert.equal(getStoredSessionToken(), 'tok_keep_123');

    shouldFail = true;
    await assert.rejects(() => api.logout(), /Server error/);
    assert.equal(getStoredSessionToken(), 'tok_keep_123');

    shouldFail = false;
    await api.logout();
    assert.equal(getStoredSessionToken(), null);
  } finally {
    setStoredSessionToken(null);
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = originalWindow;
    }
    setLocalBackendStorage(null);
  }
});
