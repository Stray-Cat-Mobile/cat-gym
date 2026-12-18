import {
  EXERCISES,
  getTodayDateKey,
  SAKURA_IMAGES,
} from '../data/sakuraData';
import type {
  AiMode,
  AppNotification,
  AuthResponse,
  AuthUserSummary,
  BootstrapResponse,
  ChatMessage,
  CreateExercisePayload,
  CreateSessionPayload,
  Exercise,
  GoalOption,
  MoodOption,
  MuscleGroupKey,
  SakuraUserState,
  UpdateProfilePayload,
  WorkoutSession,
} from '../types/api';
import { computeStreakDays } from '../utils/workoutLogic';

export const LOCAL_DB_STORAGE_KEY = 'sakuragym_local_db_v1';
export const SESSION_TOKEN_STORAGE_KEY = 'sakuragym_session_token_v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface LocalUserRecord {
  id: string;
  email: string | null;
  passwordSalt: string | null;
  passwordHash: string | null;
  isGuest: boolean;
  displayName: string;
  goal: GoalOption;
  weeklyFrequency: number;
  sessionMinutes: number;
  reminderEnabled: boolean;
  reminderTime: string;
  mochiTipsEnabled: boolean;
  themeMode: 'light' | 'dark';
  onboardingCompleted: boolean;
  lastWorkoutMood: MoodOption;
  createdAt: string;
  updatedAt: string;
  favoriteExerciseIds: string[];
  dailyCompletionsByDate: Record<string, string[]>;
}

interface LocalAuthSession {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

interface LocalCustomExercise extends Exercise {
  ownerId: string;
  createdAt: string;
}

interface LocalWorkoutSession extends WorkoutSession {
  userId: string;
}

interface LocalNotificationRecord {
  id: string;
  userId: string;
  title: string;
  body: string;
  icon: string;
  accent: 'blush' | 'tertiary' | 'mist';
  isRead: boolean;
  createdAt: string;
}

interface LocalChatRecord extends ChatMessage {
  userId: string;
}

interface LocalDbState {
  version: 1;
  users: LocalUserRecord[];
  authSessions: LocalAuthSession[];
  customExercises: LocalCustomExercise[];
  workoutSessions: LocalWorkoutSession[];
  notifications: LocalNotificationRecord[];
  chatMessages: LocalChatRecord[];
}

const VALID_GOALS = new Set<GoalOption>([
  'Giữ dáng nhẹ nhàng',
  'Tăng sức bền',
  'Thư giãn cơ thể',
]);
const VALID_MOODS = new Set<MoodOption>(['Nhẹ nhàng', 'Vừa sức', 'Hơi mệt']);
const VALID_GROUPS = new Set<Exclude<MuscleGroupKey, 'all'>>([
  'lower',
  'upper',
  'core',
  'stretch',
]);
const GROUP_LABEL_MAP: Record<Exclude<MuscleGroupKey, 'all'>, string> = {
  lower: 'Mông & Đùi',
  upper: 'Tay & Vai',
  core: 'Bụng & Lưng',
  stretch: 'Giãn cơ',
};
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const GEMINI_PLACEHOLDER_KEYS = new Set([
  'my_gemini_api_key',
  'your_gemini_api_key',
  'your_api_key',
  'gemini_api_key',
  'placeholder',
  'changeme',
  'test',
  'none',
]);

const GEMINI_PLACEHOLDER_URL_TOKENS = [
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

interface SakuraGymRuntimeConfig {
  apiBaseUrl?: unknown;
  geminiApiKey?: unknown;
  geminiBaseUrl?: unknown;
  geminiModel?: unknown;
}

function readImportMetaEnv(): Record<string, string | undefined> | undefined {
  try {
    const meta = import.meta as unknown as { env?: Record<string, string | undefined> };
    return meta?.env;
  } catch {
    return undefined;
  }
}

function readRuntimeConfig(): SakuraGymRuntimeConfig | undefined {
  try {
    if (typeof window !== 'undefined') {
      const win = window as unknown as {
        __SAKURAGYM_CONFIG__?: SakuraGymRuntimeConfig;
      };
      return win.__SAKURAGYM_CONFIG__;
    }
  } catch {
    // Ignore global config access errors
  }
  return undefined;
}

function validateGeminiKeyCandidate(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length < 16) return null;
  const lower = trimmed.toLowerCase();
  if (
    GEMINI_PLACEHOLDER_KEYS.has(lower) ||
    lower.startsWith('my_') ||
    lower.startsWith('your_') ||
    lower.startsWith('<') ||
    lower.includes('<') ||
    lower.includes('>') ||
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
  for (const token of GEMINI_PLACEHOLDER_URL_TOKENS) {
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

export function getStandaloneGeminiKey(): string | null {
  const env = readImportMetaEnv();
  const runtime = readRuntimeConfig();
  return (
    validateGeminiKeyCandidate(runtime?.geminiApiKey) ||
    validateGeminiKeyCandidate(env?.VITE_GEMINI_API_KEY)
  );
}

export function getStandaloneGeminiBaseUrl(): string | null {
  const env = readImportMetaEnv();
  const runtime = readRuntimeConfig();
  const candidates = [
    runtime?.geminiBaseUrl,
    env?.VITE_GEMINI_BASE_URL,
    env?.VITE_GEMINI_API_URL,
  ];
  for (const candidate of candidates) {
    const valid = validateGeminiBaseUrlCandidate(candidate);
    if (valid) return valid;
  }
  return null;
}

function getStandaloneGeminiModel(): string {
  const env = readImportMetaEnv();
  const runtime = readRuntimeConfig();
  const candidates = [runtime?.geminiModel, env?.VITE_GEMINI_MODEL];
  for (const candidate of candidates) {
    if (typeof candidate === 'string') {
      const trimmed = candidate.trim();
      if (
        trimmed &&
        !trimmed.includes('<') &&
        !trimmed.includes('>') &&
        !trimmed.toLowerCase().includes('placeholder')
      ) {
        return trimmed;
      }
    }
  }
  return 'gemini-2.5-flash';
}

export function isStandaloneGeminiConfigured(): boolean {
  return getStandaloneGeminiKey() !== null || getStandaloneGeminiBaseUrl() !== null;
}

const memoryStorageMap = new Map<string, string>();
const fallbackMemoryStorage: StorageLike = {
  getItem: (key) => memoryStorageMap.get(key) ?? null,
  setItem: (key, value) => {
    memoryStorageMap.set(key, value);
  },
  removeItem: (key) => {
    memoryStorageMap.delete(key);
  },
};

let customStorageOverride: StorageLike | null = null;

export function setLocalBackendStorage(storage: StorageLike | null): void {
  customStorageOverride = storage;
}

function getStorage(): StorageLike {
  if (customStorageOverride) {
    return customStorageOverride;
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Fallback to memory storage when localStorage is inaccessible
  }
  return fallbackMemoryStorage;
}

export function getStoredSessionToken(): string | null {
  try {
    const token = getStorage().getItem(SESSION_TOKEN_STORAGE_KEY);
    return token && token.trim().length > 0 ? token.trim() : null;
  } catch {
    return null;
  }
}

export function setStoredSessionToken(token: string | null): void {
  try {
    const storage = getStorage();
    if (token && token.trim().length > 0) {
      storage.setItem(SESSION_TOKEN_STORAGE_KEY, token.trim());
    } else {
      storage.removeItem(SESSION_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function createId(prefix: string): string {
  const rand =
    typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function'
      ? globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

function createRandomHex(bytes = 16): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    const buf = new Uint8Array(bytes);
    globalThis.crypto.getRandomValues(buf);
    return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  let out = '';
  for (let i = 0; i < bytes; i += 1) {
    out += Math.floor(Math.random() * 256)
      .toString(16)
      .padStart(2, '0');
  }
  return out;
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const payload = `${salt}:${password}`;
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    const encoder = new TextEncoder();
    let bytes = encoder.encode(payload);
    for (let i = 0; i < 64; i += 1) {
      const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
      bytes = new Uint8Array(digest);
    }
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  // Deterministic non-WebCrypto fallback (only used in restricted non-secure environments)
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < payload.length; i += 1) {
    const c = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function emptyDb(): LocalDbState {
  return {
    version: 1,
    users: [],
    authSessions: [],
    customExercises: [],
    workoutSessions: [],
    notifications: [],
    chatMessages: [],
  };
}

function loadDb(): LocalDbState {
  try {
    const raw = getStorage().getItem(LOCAL_DB_STORAGE_KEY);
    if (!raw) return emptyDb();
    const parsed = JSON.parse(raw) as Partial<LocalDbState>;
    return {
      version: 1,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      authSessions: Array.isArray(parsed.authSessions) ? parsed.authSessions : [],
      customExercises: Array.isArray(parsed.customExercises) ? parsed.customExercises : [],
      workoutSessions: Array.isArray(parsed.workoutSessions) ? parsed.workoutSessions : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      chatMessages: Array.isArray(parsed.chatMessages) ? parsed.chatMessages : [],
    };
  } catch {
    return emptyDb();
  }
}

function saveDb(db: LocalDbState): void {
  getStorage().setItem(LOCAL_DB_STORAGE_KEY, JSON.stringify(db));
}

function formatRelativeTimeVi(isoDate: string): string {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return 'Vừa xong';
  const diffMs = Math.max(0, Date.now() - ts);
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Vừa xong';
  if (diffMins < 60) return `${diffMins} phút trước`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Hôm qua';
  return `${diffDays} ngày trước`;
}

function toAuthUser(user: LocalUserRecord): AuthUserSummary {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    isGuest: user.isGuest,
    createdAt: user.createdAt,
  };
}

function listExercisesForUser(db: LocalDbState, userId: string): Exercise[] {
  const builtIns: Exercise[] = EXERCISES.map((ex) => ({ ...ex, isCustom: false }));
  const customs: Exercise[] = db.customExercises
    .filter((ex) => ex.ownerId === userId)
    .map(({ ownerId: _ownerId, createdAt: _createdAt, ...rest }) => ({
      ...rest,
      isCustom: true,
    }));
  return [...builtIns, ...customs];
}

function listSessionsForUser(db: LocalDbState, userId: string): WorkoutSession[] {
  return db.workoutSessions
    .filter((s) => s.userId === userId)
    .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1))
    .map(({ userId: _uid, ...session }) => session);
}

function listNotificationsForUser(db: LocalDbState, userId: string): AppNotification[] {
  return db.notifications
    .filter((n) => n.userId === userId)
    .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1))
    .map((n) => ({
      id: n.id,
      title: n.title,
      timeLabel: formatRelativeTimeVi(n.createdAt),
      body: n.body,
      icon: n.icon,
      accent: n.accent,
      isRead: n.isRead,
      createdAt: n.createdAt,
    }));
}

function listChatMessagesForUser(db: LocalDbState, userId: string): ChatMessage[] {
  return db.chatMessages
    .filter((m) => m.userId === userId)
    .sort((a, b) => ((a.createdAt || '') > (b.createdAt || '') ? 1 : -1))
    .map(({ userId: _uid, ...msg }) => msg);
}

function buildUserState(
  db: LocalDbState,
  user: LocalUserRecord,
  todayDateKey: string
): SakuraUserState {
  const userSessions = db.workoutSessions.filter((s) => s.userId === user.id);
  const completedDates = Array.from(new Set(userSessions.map((s) => s.dateKey))).sort();
  const totalSessions = userSessions.length;
  const totalMinutes = userSessions.reduce((sum, s) => sum + s.durationMinutes, 0);
  const streakDays = computeStreakDays(completedDates, todayDateKey);
  const completedTodayIds = user.dailyCompletionsByDate[todayDateKey] ?? [];
  const unreadNotificationIds = db.notifications
    .filter((n) => n.userId === user.id && !n.isRead)
    .map((n) => n.id);

  return {
    displayName: user.displayName,
    goal: user.goal,
    weeklyFrequency: user.weeklyFrequency,
    sessionMinutes: user.sessionMinutes,
    reminderEnabled: user.reminderEnabled,
    reminderTime: user.reminderTime,
    mochiTipsEnabled: user.mochiTipsEnabled,
    themeMode: user.themeMode,
    onboardingCompleted: user.onboardingCompleted,
    streakDays,
    totalMinutes,
    totalSessions,
    favoriteExerciseIds: [...user.favoriteExerciseIds],
    completedTodayIds: [...completedTodayIds],
    completedDates,
    unreadNotificationIds,
    lastWorkoutMood: user.lastWorkoutMood,
    createdAt: user.createdAt,
  };
}

function createWelcomeSeedForUser(db: LocalDbState, user: LocalUserRecord): void {
  const now = new Date().toISOString();
  db.notifications.push({
    id: createId('notif'),
    userId: user.id,
    title: 'Chào mừng đến với SakuraGym!',
    body: 'Mèo Mochi đã chuẩn bị sẵn lộ trình nhẹ nhàng ngay trên thiết bị. Hãy bắt đầu buổi tập đầu tiên khi bạn sẵn sàng nhé!',
    icon: 'alarm',
    accent: 'blush',
    isRead: false,
    createdAt: now,
  });

  db.chatMessages.push({
    id: createId('msg'),
    userId: user.id,
    role: 'mochi',
    text: `Chào ${user.displayName}! Mình là mèo Mochi. Hôm nay bạn cần mình hướng dẫn sửa tư thế hay gợi ý bài tập nhẹ nhàng nào không?`,
    createdAt: now,
  });
}

function issueSession(db: LocalDbState, userId: string): string {
  const token = createRandomHex(24);
  const now = new Date();
  const expires = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
  db.authSessions.push({
    token,
    userId,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
  });
  setStoredSessionToken(token);
  return token;
}

function resolveOrCreateUser(db: LocalDbState): {
  user: LocalUserRecord;
  sessionToken: string;
} {
  const nowIso = new Date().toISOString();
  const token = getStoredSessionToken();

  if (token) {
    const authSession = db.authSessions.find(
      (s) => s.token === token && s.expiresAt > nowIso
    );
    if (authSession) {
      const existing = db.users.find((u) => u.id === authSession.userId);
      if (existing) {
        return { user: existing, sessionToken: token };
      }
    }
  }

  // Create a fresh local guest user
  const newUser: LocalUserRecord = {
    id: createId('usr'),
    email: null,
    passwordSalt: null,
    passwordHash: null,
    isGuest: true,
    displayName: 'Linh',
    goal: 'Giữ dáng nhẹ nhàng',
    weeklyFrequency: 4,
    sessionMinutes: 15,
    reminderEnabled: true,
    reminderTime: '07:30',
    mochiTipsEnabled: true,
    themeMode: 'light',
    onboardingCompleted: false,
    lastWorkoutMood: 'Vừa sức',
    createdAt: nowIso,
    updatedAt: nowIso,
    favoriteExerciseIds: [],
    dailyCompletionsByDate: {},
  };

  db.users.push(newUser);
  createWelcomeSeedForUser(db, newUser);
  const newToken = issueSession(db, newUser.id);
  saveDb(db);
  return { user: newUser, sessionToken: newToken };
}

function requireActiveUser(db: LocalDbState): LocalUserRecord {
  const { user } = resolveOrCreateUser(db);
  return user;
}

function insertNotificationIfNew(
  db: LocalDbState,
  userId: string,
  title: string,
  body: string,
  icon: string,
  accent: 'blush' | 'tertiary' | 'mist',
  dedupeByTitle = false
): void {
  if (
    dedupeByTitle &&
    db.notifications.some((n) => n.userId === userId && n.title === title)
  ) {
    return;
  }
  db.notifications.push({
    id: createId('notif'),
    userId,
    title,
    body,
    icon,
    accent,
    isRead: false,
    createdAt: new Date().toISOString(),
  });
}

function buildLocalMochiReply(
  message: string,
  userState: SakuraUserState,
  exercises: Exercise[],
  recentSessions: WorkoutSession[]
): string {
  const q = message.toLowerCase();
  const name = userState.displayName || 'bạn';
  const libraryNames = exercises.filter((e) => e.inLibrary).map((e) => e.name);
  const customExercises = exercises.filter((e) => e.isCustom);

  const pickByGroup = (group: Exercise['group'], limit = 2): string =>
    exercises
      .filter((e) => e.group === group && e.inLibrary)
      .slice(0, limit)
      .map((e) => e.name)
      .join(', ');

  if (
    q.includes('squat') ||
    q.includes('đầu gối') ||
    q.includes('gối') ||
    q.includes('mông') ||
    q.includes('đùi')
  ) {
    return [
      `Meo meo, ${name} cứ yên tâm nhé! Khi tập Squat không tạ, bạn nhớ 3 điểm an toàn này:`,
      `• Mở rộng chân bằng vai, mũi chân hơi hướng nhẹ ra ngoài và đẩy hông ra sau như đang ngồi xuống ghế.`,
      `• Giữ đầu gối mở cùng hướng với mũi chân, không đổ chụm vào trong và không cần hạ quá sâu ngay từ đầu.`,
      `• Nếu gối vẫn hơi mỏi, mình đổi sang ${pickByGroup('lower', 2) || 'Nâng hông cơ bản'} cực êm khớp nhé!`,
    ].join('\n');
  }

  if (
    q.includes('10 phút') ||
    q.includes('nhẹ nhàng') ||
    q.includes('hôm nay') ||
    q.includes('gợi ý') ||
    q.includes('bài tập')
  ) {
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

  if (
    q.includes('ăn') ||
    q.includes('dinh dưỡng') ||
    q.includes('nước') ||
    q.includes('uống') ||
    q.includes('bữa')
  ) {
    return [
      `Mochi mách ${name} mẹo ăn uống nhẹ nhàng trước và sau buổi tập ${userState.sessionMinutes} phút nè:`,
      `• Trước tập 30–60 phút: Chọn món dễ tiêu như 1 quả chuối chín, vài lát táo hoặc nửa hộp sữa chua không đường.`,
      `• Trong và sau tập: Nhấp từng ngụm nước lọc nhỏ, sau đó bổ sung đạm nhẹ (trứng, đậu hũ, ức gà hoặc sữa đậu nành) để cơ bắp phục hồi êm ái.`,
      `• Tránh ăn quá no sát giờ tập để bụng luôn nhẹ nhõm nhé!`,
    ].join('\n');
  }

  if (
    q.includes('lưng') ||
    q.includes('vai') ||
    q.includes('cổ') ||
    q.includes('giãn') ||
    q.includes('mỏi') ||
    q.includes('đau')
  ) {
    return [
      `Nghe thấy ${name} hơi mỏi là Mochi muốn vỗ về ngay! Bạn thử chuỗi giãn cơ dịu nhẹ này trong 5 phút nhé:`,
      `• ${pickByGroup('core', 1) || 'Tư thế Mèo – Bò'}: Chuyển động chậm theo nhịp hít thở để thả lỏng cột sống.`,
      `• ${pickByGroup('stretch', 2) || 'Mở vai & giãn ngực nhẹ, Tư thế Em bé thư giãn'}: Giữ mỗi tư thế 25–30 giây, không ép căng quá mức.`,
      `Nếu có vùng nào đau nhói bất thường, bạn nhớ dừng lại và nghỉ ngơi nhé!`,
    ].join('\n');
  }

  if (
    q.includes('chuỗi') ||
    q.includes('tiến độ') ||
    q.includes('thống kê') ||
    q.includes('động lực') ||
    q.includes('mệt')
  ) {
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

function formatRecentSessionSummary(sessions: WorkoutSession[]): string {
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

interface GeminiGenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: unknown;
      }>;
    };
  }>;
}

async function requestStandaloneGeminiReply(
  userMessageText: string,
  userState: SakuraUserState,
  exercises: Exercise[],
  recentSessions: WorkoutSession[],
  historyMessages: ChatMessage[]
): Promise<string | null> {
  if (!isStandaloneGeminiConfigured()) {
    return null;
  }

  const baseUrl =
    getStandaloneGeminiBaseUrl() || 'https://generativelanguage.googleapis.com';
  const apiKey = getStandaloneGeminiKey();
  const model = getStandaloneGeminiModel();
  const url = `${baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent${
    apiKey ? `?key=${encodeURIComponent(apiKey)}` : ''
  }`;

  const exerciseNames = exercises.map((e) => `${e.name} (${e.groupLabel})`).join(', ');
  const systemInstructionText = [
    'Bạn là mèo Mochi, huấn luyện viên gym ấm áp, dễ thương, kiên nhẫn của ứng dụng SakuraGym dành cho người mới bắt đầu.',
    `Hồ sơ người dùng: tên "${userState.displayName}", mục tiêu "${userState.goal}", lịch ${userState.weeklyFrequency} buổi/tuần, thời lượng ${userState.sessionMinutes} phút/buổi, chuỗi ${userState.streakDays} ngày, tổng ${userState.totalSessions} buổi (${userState.totalMinutes} phút), cảm nhận gần nhất "${userState.lastWorkoutMood}".`,
    `Buổi tập gần đây: ${formatRecentSessionSummary(recentSessions)}.`,
    `Thư viện bài tập hiện có của người dùng: ${exerciseNames}.`,
    'Hãy trả lời bằng tiếng Việt tự nhiên, gần gũi, khích lệ nhẹ nhàng và rõ ràng.',
    'Ưu tiên câu trả lời ngắn gọn (khoảng 2–4 câu hoặc gạch đầu dòng ngắn dễ đọc trên điện thoại), luôn chú trọng an toàn khớp cho người mới.',
  ].join(' ');

  const history = historyMessages
    .filter((m) => !m.isError && m.text.trim().length > 0)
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

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
  const timeoutId = controller
    ? setTimeout(() => {
        controller.abort();
      }, 20000)
    : undefined;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstructionText }],
        },
        contents,
      }),
      ...(controller ? { signal: controller.signal } : {}),
    });

    if (!response.ok) {
      throw new Error(`Gemini HTTP ${response.status}`);
    }

    const data = (await response.json()) as GeminiGenerateContentResponse;
    const parts = data?.candidates?.[0]?.content?.parts;
    const reply = Array.isArray(parts)
      ? parts
          .map((part) => (typeof part?.text === 'string' ? part.text : ''))
          .join('')
          .trim()
      : '';

    if (!reply) {
      throw new Error('Empty Gemini response');
    }

    return reply;
  } catch (err) {
    console.warn(
      'Gemini fallback to local Mochi coach:',
      err instanceof Error ? err.message : err
    );
    return null;
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
  }
}

export const localBackend = {
  async bootstrap(dateKey?: string): Promise<BootstrapResponse> {
    const todayDateKey = dateKey && DATE_REGEX.test(dateKey) ? dateKey : getTodayDateKey();
    const db = loadDb();
    const { user, sessionToken } = resolveOrCreateUser(db);
    const geminiConfigured = isStandaloneGeminiConfigured();

    return {
      sessionToken,
      authUser: toAuthUser(user),
      userState: buildUserState(db, user, todayDateKey),
      exercises: listExercisesForUser(db, user.id),
      sessions: listSessionsForUser(db, user.id),
      notifications: listNotificationsForUser(db, user.id),
      chatMessages: listChatMessagesForUser(db, user.id),
      aiMode: geminiConfigured ? 'gemini' : 'local-coach',
      aiConfigured: geminiConfigured,
      todayDateKey,
    };
  },

  async register(email: string, password: string, displayName?: string): Promise<AuthResponse> {
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      throw new Error('Địa chỉ email không hợp lệ.');
    }
    if (typeof password !== 'string' || password.length < 6) {
      throw new Error('Mật khẩu cần có ít nhất 6 ký tự.');
    }

    const db = loadDb();
    const existingWithEmail = db.users.find(
      (u) => u.email && u.email.toLowerCase() === cleanEmail
    );
    if (existingWithEmail) {
      throw new Error('Email này đã được đăng ký. Vui lòng đăng nhập nhé!');
    }

    const salt = createRandomHex(16);
    const hash = await hashPassword(password, salt);
    const nowIso = new Date().toISOString();
    const todayDateKey = getTodayDateKey();

    const currentToken = getStoredSessionToken();
    const currentSession = currentToken
      ? db.authSessions.find((s) => s.token === currentToken && s.expiresAt > nowIso)
      : undefined;
    const currentUser = currentSession
      ? db.users.find((u) => u.id === currentSession.userId)
      : undefined;

    let targetUser: LocalUserRecord;
    let sessionToken: string;

    if (currentUser && currentUser.isGuest) {
      currentUser.email = cleanEmail;
      currentUser.passwordSalt = salt;
      currentUser.passwordHash = hash;
      currentUser.isGuest = false;
      if (displayName && displayName.trim()) {
        currentUser.displayName = displayName.trim().slice(0, 80);
      }
      currentUser.updatedAt = nowIso;
      targetUser = currentUser;
      sessionToken = currentToken!;
    } else {
      const cleanName = displayName?.trim().slice(0, 80) || 'Linh';
      targetUser = {
        id: createId('usr'),
        email: cleanEmail,
        passwordSalt: salt,
        passwordHash: hash,
        isGuest: false,
        displayName: cleanName,
        goal: 'Giữ dáng nhẹ nhàng',
        weeklyFrequency: 4,
        sessionMinutes: 15,
        reminderEnabled: true,
        reminderTime: '07:30',
        mochiTipsEnabled: true,
        themeMode: 'light',
        onboardingCompleted: false,
        lastWorkoutMood: 'Vừa sức',
        createdAt: nowIso,
        updatedAt: nowIso,
        favoriteExerciseIds: [],
        dailyCompletionsByDate: {},
      };
      db.users.push(targetUser);
      createWelcomeSeedForUser(db, targetUser);
      sessionToken = issueSession(db, targetUser.id);
    }

    saveDb(db);
    return {
      sessionToken,
      authUser: toAuthUser(targetUser),
      userState: buildUserState(db, targetUser, todayDateKey),
      exercises: listExercisesForUser(db, targetUser.id),
      sessions: listSessionsForUser(db, targetUser.id),
      notifications: listNotificationsForUser(db, targetUser.id),
      chatMessages: listChatMessagesForUser(db, targetUser.id),
    };
  },

  async login(email: string, password: string): Promise<AuthResponse> {
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail) || !password) {
      throw new Error('Vui lòng nhập email và mật khẩu hợp lệ.');
    }

    const db = loadDb();
    const user = db.users.find(
      (u) => u.email && u.email.toLowerCase() === cleanEmail && !u.isGuest
    );
    if (!user || !user.passwordSalt || !user.passwordHash) {
      throw new Error('Email hoặc mật khẩu chưa chính xác.');
    }

    const computed = await hashPassword(password, user.passwordSalt);
    if (!constantTimeEqual(computed, user.passwordHash)) {
      throw new Error('Email hoặc mật khẩu chưa chính xác.');
    }

    const sessionToken = issueSession(db, user.id);
    saveDb(db);
    const todayDateKey = getTodayDateKey();

    return {
      sessionToken,
      authUser: toAuthUser(user),
      userState: buildUserState(db, user, todayDateKey),
      exercises: listExercisesForUser(db, user.id),
      sessions: listSessionsForUser(db, user.id),
      notifications: listNotificationsForUser(db, user.id),
      chatMessages: listChatMessagesForUser(db, user.id),
    };
  },

  async logout(): Promise<{ ok: boolean }> {
    const db = loadDb();
    const token = getStoredSessionToken();
    if (token) {
      db.authSessions = db.authSessions.filter((s) => s.token !== token);
      saveDb(db);
    }
    setStoredSessionToken(null);
    return { ok: true };
  },

  async updateProfile(patch: UpdateProfilePayload): Promise<{
    authUser: AuthUserSummary;
    userState: SakuraUserState;
    notifications: AppNotification[];
  }> {
    const db = loadDb();
    const user = requireActiveUser(db);
    const wasOnboarded = user.onboardingCompleted;

    if (patch.displayName !== undefined) {
      const trimmed = patch.displayName.trim();
      if (!trimmed || trimmed.length > 80) {
        throw new Error('Tên hiển thị cần từ 1 đến 80 ký tự.');
      }
      user.displayName = trimmed;
    }
    if (patch.goal !== undefined) {
      if (!VALID_GOALS.has(patch.goal)) {
        throw new Error('Mục tiêu tập luyện không hợp lệ.');
      }
      user.goal = patch.goal;
    }
    if (patch.weeklyFrequency !== undefined) {
      if (
        !Number.isInteger(patch.weeklyFrequency) ||
        patch.weeklyFrequency < 1 ||
        patch.weeklyFrequency > 7
      ) {
        throw new Error('Số buổi mỗi tuần phải từ 1 đến 7.');
      }
      user.weeklyFrequency = patch.weeklyFrequency;
    }
    if (patch.sessionMinutes !== undefined) {
      if (
        !Number.isInteger(patch.sessionMinutes) ||
        patch.sessionMinutes < 5 ||
        patch.sessionMinutes > 120
      ) {
        throw new Error('Thời lượng buổi tập phải từ 5 đến 120 phút.');
      }
      user.sessionMinutes = patch.sessionMinutes;
    }
    if (patch.reminderEnabled !== undefined) {
      user.reminderEnabled = Boolean(patch.reminderEnabled);
    }
    if (patch.reminderTime !== undefined) {
      if (!TIME_REGEX.test(patch.reminderTime)) {
        throw new Error('Giờ nhắc tập phải có định dạng HH:MM.');
      }
      user.reminderTime = patch.reminderTime;
    }
    if (patch.mochiTipsEnabled !== undefined) {
      user.mochiTipsEnabled = Boolean(patch.mochiTipsEnabled);
    }
    if (patch.themeMode !== undefined) {
      if (patch.themeMode !== 'light' && patch.themeMode !== 'dark') {
        throw new Error('Chế độ giao diện không hợp lệ.');
      }
      user.themeMode = patch.themeMode;
    }
    if (patch.onboardingCompleted !== undefined) {
      user.onboardingCompleted = Boolean(patch.onboardingCompleted);
    }

    user.updatedAt = new Date().toISOString();

    if (!wasOnboarded && user.onboardingCompleted) {
      insertNotificationIfNew(
        db,
        user.id,
        'Lộ trình mới đã sẵn sàng!',
        `Mochi đã chuẩn bị kế hoạch "${user.goal}" (${user.weeklyFrequency} buổi/tuần) cho ${user.displayName}.`,
        'spa',
        'tertiary',
        true
      );
    }

    saveDb(db);
    const todayDateKey = getTodayDateKey();
    return {
      authUser: toAuthUser(user),
      userState: buildUserState(db, user, todayDateKey),
      notifications: listNotificationsForUser(db, user.id),
    };
  },

  async resetJourney(): Promise<{
    userState: SakuraUserState;
    sessions: WorkoutSession[];
    notifications: AppNotification[];
  }> {
    const db = loadDb();
    const user = requireActiveUser(db);

    user.onboardingCompleted = false;
    user.dailyCompletionsByDate = {};
    user.lastWorkoutMood = 'Vừa sức';
    user.updatedAt = new Date().toISOString();

    db.workoutSessions = db.workoutSessions.filter((s) => s.userId !== user.id);
    db.notifications = db.notifications.filter((n) => n.userId !== user.id);

    insertNotificationIfNew(
      db,
      user.id,
      'Bắt đầu lại nhẹ nhàng nhé!',
      'Mochi đã đặt lại tiến độ về 0 để bạn chọn lại mục tiêu và nhịp độ phù hợp nhất.',
      'refresh',
      'mist'
    );

    saveDb(db);
    const todayDateKey = getTodayDateKey();
    return {
      userState: buildUserState(db, user, todayDateKey),
      sessions: [],
      notifications: listNotificationsForUser(db, user.id),
    };
  },

  async createExercise(payload: CreateExercisePayload): Promise<{ exercise: Exercise }> {
    const name = payload.name.trim();
    const repsLabel = payload.repsLabel.trim();
    const description = payload.description.trim();

    if (!name || name.length > 80) {
      throw new Error('Tên bài tập cần từ 1 đến 80 ký tự.');
    }
    if (!VALID_GROUPS.has(payload.group)) {
      throw new Error('Nhóm cơ không hợp lệ.');
    }
    if (!Number.isInteger(payload.sets) || payload.sets < 1 || payload.sets > 20) {
      throw new Error('Số hiệp phải từ 1 đến 20.');
    }
    if (!repsLabel || repsLabel.length > 40) {
      throw new Error('Số lần/thời gian mỗi hiệp không hợp lệ.');
    }
    if (
      !Number.isInteger(payload.restSeconds) ||
      payload.restSeconds < 5 ||
      payload.restSeconds > 300
    ) {
      throw new Error('Thời gian nghỉ phải từ 5 đến 300 giây.');
    }
    if (!description || description.length > 500) {
      throw new Error('Mô tả bài tập cần từ 1 đến 500 ký tự.');
    }

    const db = loadDb();
    const user = requireActiveUser(db);
    const groupLabel = GROUP_LABEL_MAP[payload.group];
    const mochiTip =
      payload.mochiTip?.trim().slice(0, 300) ||
      'Thực hiện chậm rãi, hít thở đều và ưu tiên cảm giác dễ chịu ở khớp nhé!';

    const customExercise: LocalCustomExercise = {
      id: createId('ex'),
      ownerId: user.id,
      name,
      group: payload.group,
      groupLabel,
      level: 'Tự tạo',
      icon: 'fitness_center',
      summaryLine: `${groupLabel} • ${payload.sets} hiệp × ${repsLabel}`,
      todayMeta: `${payload.sets} hiệp × ${repsLabel} • Nghỉ ${payload.restSeconds} giây`,
      description,
      sets: payload.sets,
      repsLabel,
      restSeconds: payload.restSeconds,
      heroImage: SAKURA_IMAGES.mochiCoach,
      muscleImage: SAKURA_IMAGES.muscleSquat,
      targetMuscles: [{ name: groupLabel, role: 'Tác động chính', isPrimary: true }],
      steps: [
        {
          stepNumber: 1,
          title: 'Thực hiện nhịp nhàng',
          description,
        },
      ],
      mochiTip,
      inTodayWorkout: false,
      inLibrary: true,
      isCustom: true,
      createdAt: new Date().toISOString(),
    };

    db.customExercises.push(customExercise);
    saveDb(db);

    const { ownerId: _ownerId, createdAt: _createdAt, ...exerciseDto } = customExercise;
    return { exercise: exerciseDto };
  },

  async deleteExercise(id: string): Promise<{ ok: boolean }> {
    const db = loadDb();
    const user = requireActiveUser(db);

    const idx = db.customExercises.findIndex((ex) => ex.id === id);
    if (idx === -1) {
      throw new Error('Không tìm thấy bài tập cần xóa.');
    }
    if (db.customExercises[idx].ownerId !== user.id) {
      throw new Error('Bạn không có quyền xóa bài tập này.');
    }

    db.customExercises.splice(idx, 1);
    user.favoriteExerciseIds = user.favoriteExerciseIds.filter((fav) => fav !== id);
    for (const dateKey of Object.keys(user.dailyCompletionsByDate)) {
      user.dailyCompletionsByDate[dateKey] = user.dailyCompletionsByDate[dateKey].filter(
        (exId) => exId !== id
      );
    }

    saveDb(db);
    return { ok: true };
  },

  async toggleFavorite(exerciseId: string): Promise<{ favoriteExerciseIds: string[] }> {
    const db = loadDb();
    const user = requireActiveUser(db);
    const exists = listExercisesForUser(db, user.id).some((ex) => ex.id === exerciseId);
    if (!exists) {
      throw new Error('Không tìm thấy bài tập.');
    }

    if (user.favoriteExerciseIds.includes(exerciseId)) {
      user.favoriteExerciseIds = user.favoriteExerciseIds.filter((id) => id !== exerciseId);
    } else {
      user.favoriteExerciseIds = [...user.favoriteExerciseIds, exerciseId].slice(0, 30);
    }
    user.updatedAt = new Date().toISOString();
    saveDb(db);
    return { favoriteExerciseIds: [...user.favoriteExerciseIds] };
  },

  async toggleTodayExercise(
    exerciseId: string,
    dateKey?: string
  ): Promise<{ completedTodayIds: string[] }> {
    const targetDate = dateKey && DATE_REGEX.test(dateKey) ? dateKey : getTodayDateKey();
    const db = loadDb();
    const user = requireActiveUser(db);

    const current = user.dailyCompletionsByDate[targetDate] ?? [];
    if (current.includes(exerciseId)) {
      user.dailyCompletionsByDate[targetDate] = current.filter((id) => id !== exerciseId);
    } else {
      user.dailyCompletionsByDate[targetDate] = [...current, exerciseId].slice(0, 20);
    }
    user.updatedAt = new Date().toISOString();
    saveDb(db);
    return { completedTodayIds: [...user.dailyCompletionsByDate[targetDate]] };
  },

  async createSession(payload: CreateSessionPayload): Promise<{
    session: WorkoutSession;
    userState: SakuraUserState;
    notifications: AppNotification[];
  }> {
    const workoutTitle = payload.workoutTitle.trim();
    if (!workoutTitle || workoutTitle.length > 100) {
      throw new Error('Tên buổi tập không hợp lệ.');
    }
    if (!Number.isInteger(payload.durationMinutes) || payload.durationMinutes < 1 || payload.durationMinutes > 180) {
      throw new Error('Thời lượng buổi tập không hợp lệ.');
    }
    if (
      !Number.isInteger(payload.totalExercises) ||
      payload.totalExercises < 1 ||
      payload.totalExercises > 30 ||
      !Number.isInteger(payload.completedExercises) ||
      payload.completedExercises < 0 ||
      payload.completedExercises > payload.totalExercises
    ) {
      throw new Error('Số bài tập hoàn thành không hợp lệ.');
    }
    if (!VALID_MOODS.has(payload.mood)) {
      throw new Error('Cảm nhận sau buổi tập không hợp lệ.');
    }

    const dateKey =
      payload.dateKey && DATE_REGEX.test(payload.dateKey)
        ? payload.dateKey
        : getTodayDateKey();

    const db = loadDb();
    const user = requireActiveUser(db);
    const createdAt = new Date().toISOString();

    const cleanExerciseIds = Array.isArray(payload.exerciseIds)
      ? payload.exerciseIds.filter((id) => typeof id === 'string').slice(0, 30)
      : [];

    const sessionRecord: LocalWorkoutSession = {
      id: createId('sess'),
      userId: user.id,
      workoutTitle,
      durationMinutes: payload.durationMinutes,
      completedExercises: payload.completedExercises,
      totalExercises: payload.totalExercises,
      exerciseIds: cleanExerciseIds,
      mood: payload.mood,
      dateKey,
      createdAt,
    };

    db.workoutSessions.push(sessionRecord);

    const existingToday = user.dailyCompletionsByDate[dateKey] ?? [];
    user.dailyCompletionsByDate[dateKey] = Array.from(
      new Set([...existingToday, ...cleanExerciseIds])
    ).slice(0, 20);
    user.lastWorkoutMood = payload.mood;
    user.updatedAt = createdAt;

    const updatedState = buildUserState(db, user, dateKey);

    insertNotificationIfNew(
      db,
      user.id,
      `Đã lưu buổi "${workoutTitle}"`,
      `Tuyệt vời! Bạn vừa hoàn thành ${payload.durationMinutes} phút tập luyện (${payload.mood}).`,
      'check_circle',
      'blush'
    );

    if (updatedState.totalSessions === 1) {
      insertNotificationIfNew(
        db,
        user.id,
        'Hoàn thành buổi tập đầu tiên!',
        'Bạn đã mở khóa huy hiệu Bước khởi đầu cùng mèo Mochi.',
        'emoji_events',
        'tertiary',
        true
      );
    }
    if (updatedState.streakDays >= 7) {
      insertNotificationIfNew(
        db,
        user.id,
        'Chạm mốc chuỗi 7 ngày!',
        'Bạn đã mở khóa huy hiệu Cánh hoa bền bỉ với 7 ngày tập liên tiếp.',
        'local_fire_department',
        'tertiary',
        true
      );
    }
    if (updatedState.totalMinutes >= 100) {
      insertNotificationIfNew(
        db,
        user.id,
        'Cột mốc 100 phút tập luyện!',
        'Bạn đã tích lũy hơn 100 phút vận động dịu nhẹ. Mochi tự hào về bạn lắm!',
        'workspace_premium',
        'mist',
        true
      );
    }

    saveDb(db);

    const { userId: _uid, ...sessionDto } = sessionRecord;
    return {
      session: sessionDto,
      userState: buildUserState(db, user, dateKey),
      notifications: listNotificationsForUser(db, user.id),
    };
  },

  async deleteSession(sessionId: string): Promise<{ ok: boolean; userState: SakuraUserState }> {
    const db = loadDb();
    const user = requireActiveUser(db);

    const idx = db.workoutSessions.findIndex(
      (s) => s.id === sessionId && s.userId === user.id
    );
    if (idx === -1) {
      throw new Error('Không tìm thấy buổi tập cần xóa.');
    }

    db.workoutSessions.splice(idx, 1);
    saveDb(db);

    return {
      ok: true,
      userState: buildUserState(db, user, getTodayDateKey()),
    };
  },

  async markNotificationRead(id: string): Promise<{
    notification: AppNotification;
    unreadNotificationIds: string[];
  }> {
    const db = loadDb();
    const user = requireActiveUser(db);

    const notif = db.notifications.find((n) => n.id === id && n.userId === user.id);
    if (!notif) {
      throw new Error('Không tìm thấy thông báo.');
    }
    notif.isRead = true;
    saveDb(db);

    return {
      notification: {
        id: notif.id,
        title: notif.title,
        timeLabel: formatRelativeTimeVi(notif.createdAt),
        body: notif.body,
        icon: notif.icon,
        accent: notif.accent,
        isRead: notif.isRead,
        createdAt: notif.createdAt,
      },
      unreadNotificationIds: db.notifications
        .filter((n) => n.userId === user.id && !n.isRead)
        .map((n) => n.id),
    };
  },

  async markAllNotificationsRead(): Promise<{ unreadNotificationIds: string[] }> {
    const db = loadDb();
    const user = requireActiveUser(db);

    for (const notif of db.notifications) {
      if (notif.userId === user.id) {
        notif.isRead = true;
      }
    }
    saveDb(db);
    return { unreadNotificationIds: [] };
  },

  async deleteNotification(id: string): Promise<{
    ok: boolean;
    unreadNotificationIds: string[];
  }> {
    const db = loadDb();
    const user = requireActiveUser(db);

    const beforeLen = db.notifications.length;
    db.notifications = db.notifications.filter(
      (n) => !(n.id === id && n.userId === user.id)
    );
    if (db.notifications.length === beforeLen) {
      throw new Error('Không tìm thấy thông báo cần xóa.');
    }
    saveDb(db);

    return {
      ok: true,
      unreadNotificationIds: db.notifications
        .filter((n) => n.userId === user.id && !n.isRead)
        .map((n) => n.id),
    };
  },

  async sendChatMessage(message: string): Promise<{
    userMessage: ChatMessage;
    mochiMessage: ChatMessage;
    reply: string;
    aiMode: AiMode;
  }> {
    const cleanText = message.trim();
    if (!cleanText || cleanText.length > 1000) {
      throw new Error('Tin nhắn cần từ 1 đến 1000 ký tự.');
    }

    const db = loadDb();
    const user = requireActiveUser(db);
    const todayDateKey = getTodayDateKey();
    const userState = buildUserState(db, user, todayDateKey);
    const exercises = listExercisesForUser(db, user.id);
    const recentSessions = listSessionsForUser(db, user.id).slice(0, 5);
    const historyMessages = listChatMessagesForUser(db, user.id);

    const userCreatedAt = new Date().toISOString();
    const userRecord: LocalChatRecord = {
      id: createId('msg'),
      userId: user.id,
      role: 'user',
      text: cleanText,
      isError: false,
      createdAt: userCreatedAt,
    };
    db.chatMessages.push(userRecord);

    const geminiReply = await requestStandaloneGeminiReply(
      cleanText,
      userState,
      exercises,
      recentSessions,
      historyMessages
    );
    const aiMode: AiMode = geminiReply ? 'gemini' : 'local-coach';
    const reply =
      geminiReply ?? buildLocalMochiReply(cleanText, userState, exercises, recentSessions);

    const mochiCreatedAt = new Date(
      Math.max(Date.now(), Date.parse(userCreatedAt) + 1)
    ).toISOString();
    const mochiRecord: LocalChatRecord = {
      id: createId('msg'),
      userId: user.id,
      role: 'mochi',
      text: reply,
      isError: false,
      createdAt: mochiCreatedAt,
    };
    db.chatMessages.push(mochiRecord);
    saveDb(db);

    const { userId: _u1, ...userMessage } = userRecord;
    const { userId: _u2, ...mochiMessage } = mochiRecord;
    return {
      userMessage,
      mochiMessage,
      reply,
      aiMode,
    };
  },

  async clearChatMessages(): Promise<{ messages: ChatMessage[] }> {
    const db = loadDb();
    const user = requireActiveUser(db);

    db.chatMessages = db.chatMessages.filter((m) => m.userId !== user.id);
    db.chatMessages.push({
      id: createId('msg'),
      userId: user.id,
      role: 'mochi',
      text: `Đã làm mới cuộc trò chuyện rồi nha ${user.displayName}! Bạn muốn hỏi Mochi điều gì tiếp theo?`,
      isError: false,
      createdAt: new Date().toISOString(),
    });
    saveDb(db);

    return {
      messages: listChatMessagesForUser(db, user.id),
    };
  },
};
