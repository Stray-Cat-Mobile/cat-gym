import crypto from 'node:crypto';
import { MongoClient, type Collection, type Db } from 'mongodb';
import {
  hashPassword,
  HttpError,
  verifyPassword,
} from './auth.ts';
import {
  BUILTIN_EXERCISES,
  computeStreakDays,
  formatLocalDateKey,
  formatRelativeTimeVi,
  mapAuthUser,
  normalizeDateKey,
  type ChatMessageDto,
  type ExerciseDto,
  type ExerciseStep,
  type GoalOption,
  type MoodOption,
  type MuscleGroup,
  type NotificationAccent,
  type NotificationDto,
  type TargetMuscle,
  type ThemeMode,
  type UserRow,
  type WorkoutSessionDto,
} from './db.ts';
import {
  parseCreateExerciseInput,
  parseCreateSessionInput,
  parseProfileUpdate,
  SESSION_TTL_MS,
  validateLoginInput,
  validateRegisterInput,
  validateSessionsMonth,
  type AppStore,
  type AuthSessionBundle,
} from './store.ts';

interface UserDoc {
  id: string;
  email: string | null;
  password_hash: string | null;
  is_guest: number;
  display_name: string;
  goal: GoalOption;
  weekly_frequency: number;
  session_minutes: number;
  reminder_enabled: number;
  reminder_time: string;
  mochi_tips_enabled: number;
  theme_mode: ThemeMode;
  onboarding_completed: number;
  last_workout_mood: MoodOption;
  created_at: string;
  updated_at: string;
}

interface AuthSessionDoc {
  token: string;
  user_id: string;
  created_at: string;
  expires_at: string;
  expires_at_date?: Date;
}

interface ExerciseDoc {
  id: string;
  owner_id: string | null;
  name: string;
  muscle_group: MuscleGroup;
  group_label: string;
  level: string;
  icon: string;
  summary_line: string;
  today_meta: string;
  description: string;
  sets: number;
  reps_label: string;
  rest_seconds: number;
  hero_image: string;
  muscle_image: string;
  target_muscles: TargetMuscle[];
  steps: ExerciseStep[];
  mochi_tip: string;
  in_today_workout: boolean;
  in_library: boolean;
  sort_order: number;
  created_at: string;
}

interface UserFavoriteDoc {
  user_id: string;
  exercise_id: string;
  created_at: string;
}

interface DailyCompletionDoc {
  user_id: string;
  date_key: string;
  exercise_id: string;
  completed_at: string;
}

interface WorkoutSessionDoc {
  id: string;
  user_id: string;
  workout_title: string;
  duration_minutes: number;
  completed_exercises: number;
  total_exercises: number;
  exercise_ids: string[];
  mood: MoodOption;
  date_key: string;
  created_at: string;
}

interface NotificationDoc {
  id: string;
  user_id: string;
  title: string;
  body: string;
  icon: string;
  accent: NotificationAccent;
  is_read: boolean;
  created_at: string;
}

interface ChatMessageDoc {
  id: string;
  user_id: string;
  role: 'user' | 'mochi';
  text: string;
  is_error: boolean;
  created_at: string;
}

const PLACEHOLDER_URI_TOKENS = [
  'placeholder',
  'changeme',
  'your_',
  'your-',
  'username:password',
  'user:password',
  'user:pass',
  '<user>',
  '<password>',
  '<cluster>',
  '<dbname>',
  'example.com',
  'example.org',
  '...',
];

function validateMongoUriCandidate(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const match = /^mongodb(\+srv)?:\/\/([^\s/?#]+)/i.exec(trimmed);
  if (!match) return null;

  const authority = match[2];
  if (!authority) return null;
  const hostPart = authority.includes('@') ? authority.split('@').pop() ?? '' : authority;
  if (!hostPart || hostPart.startsWith(':') || hostPart.endsWith(':')) {
    return null;
  }

  const lower = trimmed.toLowerCase();
  if (lower.includes('<') || lower.includes('>')) {
    return null;
  }
  for (const token of PLACEHOLDER_URI_TOKENS) {
    if (lower.includes(token)) {
      return null;
    }
  }

  return trimmed;
}

export function getConfiguredMongoUri(): string | null {
  const candidates = [process.env.MONGODB_URI, process.env.MONGO_URL];
  for (const candidate of candidates) {
    const valid = validateMongoUriCandidate(candidate);
    if (valid) return valid;
  }
  return null;
}

function extractDbNameFromUri(mongoUri: string): string | null {
  const schemeEnd = mongoUri.indexOf('://');
  if (schemeEnd === -1) return null;
  const afterScheme = mongoUri.slice(schemeEnd + 3);
  const slashIdx = afterScheme.indexOf('/');
  if (slashIdx === -1) return null;
  const pathAndQuery = afterScheme.slice(slashIdx + 1);
  const queryIdx = pathAndQuery.indexOf('?');
  const dbPart = (queryIdx === -1 ? pathAndQuery : pathAndQuery.slice(0, queryIdx)).trim();
  return dbPart.length > 0 ? decodeURIComponent(dbPart) : null;
}

function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  );
}

function mapExerciseDoc(doc: ExerciseDoc): ExerciseDto {
  return {
    id: doc.id,
    name: doc.name,
    group: doc.muscle_group,
    groupLabel: doc.group_label,
    level: doc.level,
    icon: doc.icon,
    summaryLine: doc.summary_line,
    todayMeta: doc.today_meta,
    description: doc.description,
    sets: doc.sets,
    repsLabel: doc.reps_label,
    restSeconds: doc.rest_seconds,
    heroImage: doc.hero_image,
    muscleImage: doc.muscle_image,
    targetMuscles: doc.target_muscles,
    steps: doc.steps,
    mochiTip: doc.mochi_tip,
    inTodayWorkout: doc.in_today_workout,
    inLibrary: doc.in_library,
    isCustom: Boolean(doc.owner_id),
  };
}

function mapNotificationDoc(doc: NotificationDoc): NotificationDto {
  return {
    id: doc.id,
    title: doc.title,
    timeLabel: formatRelativeTimeVi(doc.created_at),
    body: doc.body,
    icon: doc.icon,
    accent: doc.accent,
    isRead: Boolean(doc.is_read),
    createdAt: doc.created_at,
  };
}

function mapChatMessageDoc(doc: ChatMessageDoc): ChatMessageDto {
  return {
    id: doc.id,
    role: doc.role,
    text: doc.text,
    isError: Boolean(doc.is_error),
    createdAt: doc.created_at,
  };
}

function mapSessionDoc(doc: WorkoutSessionDoc): WorkoutSessionDto {
  return {
    id: doc.id,
    workoutTitle: doc.workout_title,
    durationMinutes: doc.duration_minutes,
    completedExercises: doc.completed_exercises,
    totalExercises: doc.total_exercises,
    exerciseIds: doc.exercise_ids,
    mood: doc.mood,
    dateKey: doc.date_key,
    createdAt: doc.created_at,
  };
}

interface Collections {
  users: Collection<UserDoc>;
  authSessions: Collection<AuthSessionDoc>;
  exercises: Collection<ExerciseDoc>;
  userFavorites: Collection<UserFavoriteDoc>;
  dailyCompletions: Collection<DailyCompletionDoc>;
  workoutSessions: Collection<WorkoutSessionDoc>;
  notifications: Collection<NotificationDoc>;
  chatMessages: Collection<ChatMessageDoc>;
}

function getCollections(db: Db): Collections {
  return {
    users: db.collection<UserDoc>('users'),
    authSessions: db.collection<AuthSessionDoc>('auth_sessions'),
    exercises: db.collection<ExerciseDoc>('exercises'),
    userFavorites: db.collection<UserFavoriteDoc>('user_favorites'),
    dailyCompletions: db.collection<DailyCompletionDoc>('daily_exercise_completions'),
    workoutSessions: db.collection<WorkoutSessionDoc>('workout_sessions'),
    notifications: db.collection<NotificationDoc>('notifications'),
    chatMessages: db.collection<ChatMessageDoc>('chat_messages'),
  };
}

async function ensureIndexes(cols: Collections): Promise<void> {
  await Promise.all([
    cols.users.createIndex({ id: 1 }, { unique: true }),
    cols.users.createIndex(
      { email: 1 },
      { unique: true, partialFilterExpression: { email: { $type: 'string' } } }
    ),
    cols.authSessions.createIndex({ token: 1 }, { unique: true }),
    cols.authSessions.createIndex({ user_id: 1 }),
    cols.authSessions.createIndex({ expires_at_date: 1 }, { expireAfterSeconds: 0 }),
    cols.exercises.createIndex({ id: 1 }, { unique: true }),
    cols.exercises.createIndex({ owner_id: 1 }),
    cols.userFavorites.createIndex({ user_id: 1, exercise_id: 1 }, { unique: true }),
    cols.dailyCompletions.createIndex(
      { user_id: 1, date_key: 1, exercise_id: 1 },
      { unique: true }
    ),
    cols.workoutSessions.createIndex({ id: 1 }, { unique: true }),
    cols.workoutSessions.createIndex({ user_id: 1, date_key: 1 }),
    cols.notifications.createIndex({ id: 1 }, { unique: true }),
    cols.notifications.createIndex({ user_id: 1, created_at: -1 }),
    cols.chatMessages.createIndex({ id: 1 }, { unique: true }),
    cols.chatMessages.createIndex({ user_id: 1, created_at: 1 }),
  ]);
}

async function seedBuiltInExercises(cols: Collections): Promise<void> {
  const seededAt = '2026-01-01T00:00:00.000Z';
  const ops = BUILTIN_EXERCISES.map((ex, idx) => ({
    updateOne: {
      filter: { id: ex.id, owner_id: null },
      update: {
        $set: {
          name: ex.name,
          muscle_group: ex.group,
          group_label: ex.groupLabel,
          level: ex.level,
          icon: ex.icon,
          summary_line: ex.summaryLine,
          today_meta: ex.todayMeta,
          description: ex.description,
          sets: ex.sets,
          reps_label: ex.repsLabel,
          rest_seconds: ex.restSeconds,
          hero_image: ex.heroImage,
          muscle_image: ex.muscleImage,
          target_muscles: ex.targetMuscles,
          steps: ex.steps,
          mochi_tip: ex.mochiTip,
          in_today_workout: Boolean(ex.inTodayWorkout),
          in_library: ex.inLibrary !== false,
          sort_order: idx,
        },
        $setOnInsert: {
          id: ex.id,
          owner_id: null,
          created_at: seededAt,
        },
      },
      upsert: true,
    },
  }));

  if (ops.length > 0) {
    await cols.exercises.bulkWrite(ops, { ordered: false });
  }
}

export async function createMongoStore(
  mongoUri: string,
  dbName?: string
): Promise<AppStore> {
  const client = new MongoClient(mongoUri);
  await client.connect();

  const resolvedDbName =
    dbName?.trim() ||
    process.env.MONGODB_DB_NAME?.trim() ||
    extractDbNameFromUri(mongoUri) ||
    'sakuragym';

  return createMongoStoreFromDb(client.db(resolvedDbName), {
    close: () => client.close(),
  });
}

export async function createMongoStoreFromDb(
  db: Db,
  options?: { close?: () => Promise<void> }
): Promise<AppStore> {
  const cols = getCollections(db);

  await ensureIndexes(cols);
  await seedBuiltInExercises(cols);

  async function getUserById(userId: string): Promise<UserRow | null> {
    const doc = await cols.users.findOne({ id: userId }, { projection: { _id: 0 } });
    return doc ?? null;
  }

  async function createAuthSession(userId: string): Promise<string> {
    const token = crypto.randomBytes(32).toString('hex');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
    await cols.authSessions.insertOne({
      token,
      user_id: userId,
      created_at: now.toISOString(),
      expires_at: expiresAt.toISOString(),
      expires_at_date: expiresAt,
    });
    return token;
  }

  async function resolveByToken(
    token: string | null
  ): Promise<{ user: UserRow; token: string } | null> {
    if (!token) return null;
    const sessionDoc = await cols.authSessions.findOne(
      { token },
      { projection: { _id: 0 } }
    );
    if (!sessionDoc) return null;

    if (Date.parse(sessionDoc.expires_at) <= Date.now()) {
      await cols.authSessions.deleteOne({ token });
      return null;
    }

    const user = await getUserById(sessionDoc.user_id);
    if (!user) return null;
    return { user, token };
  }

  async function insertNotificationDoc(params: {
    id: string;
    userId: string;
    title: string;
    body: string;
    icon: string;
    accent: NotificationAccent;
    isRead?: boolean;
    createdAt?: string;
  }): Promise<NotificationDto> {
    const createdAt = params.createdAt ?? new Date().toISOString();
    const doc: NotificationDoc = {
      id: params.id,
      user_id: params.userId,
      title: params.title,
      body: params.body,
      icon: params.icon,
      accent: params.accent,
      is_read: Boolean(params.isRead),
      created_at: createdAt,
    };
    await cols.notifications.insertOne(doc);
    return mapNotificationDoc(doc);
  }

  async function insertChatMessageDoc(params: {
    id: string;
    userId: string;
    role: 'user' | 'mochi';
    text: string;
    isError?: boolean;
    createdAt?: string;
  }): Promise<ChatMessageDto> {
    const createdAt = params.createdAt ?? new Date().toISOString();
    const doc: ChatMessageDoc = {
      id: params.id,
      user_id: params.userId,
      role: params.role,
      text: params.text,
      is_error: Boolean(params.isError),
      created_at: createdAt,
    };
    await cols.chatMessages.insertOne(doc);
    return mapChatMessageDoc(doc);
  }

  async function seedWelcomeUserData(userId: string, displayName: string): Promise<void> {
    const now = new Date().toISOString();
    await Promise.all([
      insertNotificationDoc({
        id: `notif_welcome_${crypto.randomUUID()}`,
        userId,
        title: 'Chào mừng bạn đến với SakuraGym!',
        body: 'Mèo Mochi đã sẵn sàng đồng hành cùng bạn với những bài tập nhẹ nhàng, an toàn cho người mới mỗi ngày.',
        icon: 'pets',
        accent: 'blush',
        isRead: false,
        createdAt: now,
      }),
      insertChatMessageDoc({
        id: `chat_welcome_${crypto.randomUUID()}`,
        userId,
        role: 'mochi',
        text: `Chào ${displayName}! Mình là mèo Mochi. Hôm nay bạn muốn khởi động nhẹ nhàng, hỏi sửa tư thế hay chọn bài tập phù hợp với mục tiêu của mình nào?`,
        isError: false,
        createdAt: now,
      }),
    ]);
  }

  async function provisionGuestUser(): Promise<{ user: UserRow; token: string }> {
    const userId = `usr_${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const doc: UserDoc = {
      id: userId,
      email: null,
      password_hash: null,
      is_guest: 1,
      display_name: 'Linh',
      goal: 'Giữ dáng nhẹ nhàng',
      weekly_frequency: 4,
      session_minutes: 15,
      reminder_enabled: 1,
      reminder_time: '07:30',
      mochi_tips_enabled: 1,
      theme_mode: 'light',
      onboarding_completed: 0,
      last_workout_mood: 'Vừa sức',
      created_at: now,
      updated_at: now,
    };
    await cols.users.insertOne(doc);
    await seedWelcomeUserData(userId, 'Linh');
    const token = await createAuthSession(userId);
    return { user: doc, token };
  }

  async function listExercisesForUser(userId: string | null): Promise<ExerciseDto[]> {
    const filter = userId
      ? { $or: [{ owner_id: null }, { owner_id: userId }] }
      : { owner_id: null };
    const docs = await cols.exercises
      .find(filter, { projection: { _id: 0 } })
      .sort({ sort_order: 1, created_at: 1 })
      .toArray();
    return docs.map(mapExerciseDoc);
  }

  async function getExerciseForUser(
    exerciseId: string,
    userId: string
  ): Promise<ExerciseDoc | null> {
    const doc = await cols.exercises.findOne(
      {
        id: exerciseId,
        $or: [{ owner_id: null }, { owner_id: userId }],
      },
      { projection: { _id: 0 } }
    );
    return doc ?? null;
  }

  async function listSessionsForUser(
    userId: string,
    month?: string
  ): Promise<WorkoutSessionDto[]> {
    const filter: Record<string, unknown> = { user_id: userId };
    if (month) {
      filter.date_key = { $regex: `^${month}-` };
    }
    const docs = await cols.workoutSessions
      .find(filter, { projection: { _id: 0 } })
      .sort({ date_key: -1, created_at: -1 })
      .toArray();
    return docs.map(mapSessionDoc);
  }

  async function listNotificationsForUser(userId: string): Promise<NotificationDto[]> {
    const docs = await cols.notifications
      .find({ user_id: userId }, { projection: { _id: 0 } })
      .sort({ created_at: -1 })
      .toArray();
    return docs.map(mapNotificationDoc);
  }

  async function getUnreadNotificationIds(userId: string): Promise<string[]> {
    const docs = await cols.notifications
      .find({ user_id: userId, is_read: false }, { projection: { _id: 0, id: 1 } })
      .sort({ created_at: -1 })
      .toArray();
    return docs.map((d) => d.id);
  }

  async function listChatMessagesForUser(userId: string): Promise<ChatMessageDto[]> {
    const docs = await cols.chatMessages
      .find({ user_id: userId }, { projection: { _id: 0 } })
      .sort({ created_at: 1 })
      .toArray();
    return docs.map(mapChatMessageDoc);
  }

  async function buildUserState(
    user: UserRow,
    todayDateKey: string = formatLocalDateKey()
  ) {
    const [sessions, favorites, completions, unreadNotificationIds] = await Promise.all([
      cols.workoutSessions
        .find(
          { user_id: user.id },
          { projection: { _id: 0, duration_minutes: 1, date_key: 1 } }
        )
        .toArray(),
      cols.userFavorites
        .find({ user_id: user.id }, { projection: { _id: 0, exercise_id: 1 } })
        .sort({ created_at: 1 })
        .toArray(),
      cols.dailyCompletions
        .find(
          { user_id: user.id, date_key: todayDateKey },
          { projection: { _id: 0, exercise_id: 1 } }
        )
        .sort({ completed_at: 1 })
        .toArray(),
      getUnreadNotificationIds(user.id),
    ]);

    const totalSessions = sessions.length;
    const totalMinutes = sessions.reduce((acc, s) => acc + (s.duration_minutes ?? 0), 0);
    const completedDates = Array.from(new Set(sessions.map((s) => s.date_key))).sort();
    const streakDays = computeStreakDays(completedDates, todayDateKey);

    return {
      displayName: user.display_name,
      goal: user.goal,
      weeklyFrequency: user.weekly_frequency,
      sessionMinutes: user.session_minutes,
      reminderEnabled: Boolean(user.reminder_enabled),
      reminderTime: user.reminder_time,
      mochiTipsEnabled: Boolean(user.mochi_tips_enabled),
      themeMode: user.theme_mode,
      onboardingCompleted: Boolean(user.onboarding_completed),
      streakDays,
      totalMinutes,
      totalSessions,
      favoriteExerciseIds: favorites.map((f) => f.exercise_id),
      completedTodayIds: completions.map((c) => c.exercise_id),
      completedDates,
      unreadNotificationIds,
      lastWorkoutMood: user.last_workout_mood,
      createdAt: user.created_at,
    };
  }

  async function buildAuthBundle(
    user: UserRow,
    token: string,
    todayDateKey: string
  ): Promise<AuthSessionBundle> {
    const [userState, exercises, sessions, notifications, chatMessages] = await Promise.all([
      buildUserState(user, todayDateKey),
      listExercisesForUser(user.id),
      listSessionsForUser(user.id),
      listNotificationsForUser(user.id),
      listChatMessagesForUser(user.id),
    ]);
    return {
      user,
      token,
      authUser: mapAuthUser(user),
      userState,
      exercises,
      sessions,
      notifications,
      chatMessages,
    };
  }

  return {
    dbType: 'mongodb',

    async close() {
      await options?.close?.();
    },

    async bootstrap(token, todayDateKey) {
      const normalizedDate = normalizeDateKey(todayDateKey);
      const resolved = await resolveByToken(token);
      const { user, token: activeToken } = resolved ?? (await provisionGuestUser());
      return buildAuthBundle(user, activeToken, normalizedDate);
    },

    async resolveAuthenticatedUser(token) {
      return resolveByToken(token);
    },

    async registerOrUpgradeUser(params) {
      const normalizedDate = normalizeDateKey(params.todayDateKey);
      const { email, password, nextDisplayName } = validateRegisterInput({
        email: params.email,
        password: params.password,
        displayName: params.displayName,
      });

      const existingEmailUser = await cols.users.findOne(
        { email },
        { projection: { _id: 0, id: 1 } }
      );
      if (existingEmailUser) {
        throw new HttpError(409, 'Email này đã được đăng ký. Bạn hãy thử đăng nhập nhé!');
      }

      const resolved = await resolveByToken(params.token);
      const passwordHash = await hashPassword(password);
      const now = new Date().toISOString();

      let userId: string;
      try {
        if (resolved?.user && resolved.user.is_guest === 1) {
          userId = resolved.user.id;
          const finalName = nextDisplayName ?? resolved.user.display_name;
          await cols.users.updateOne(
            { id: userId },
            {
              $set: {
                email,
                password_hash: passwordHash,
                is_guest: 0,
                display_name: finalName,
                updated_at: now,
              },
            }
          );
        } else {
          userId = `usr_${crypto.randomUUID()}`;
          const finalName = nextDisplayName ?? 'Linh';
          await cols.users.insertOne({
            id: userId,
            email,
            password_hash: passwordHash,
            is_guest: 0,
            display_name: finalName,
            goal: 'Giữ dáng nhẹ nhàng',
            weekly_frequency: 4,
            session_minutes: 15,
            reminder_enabled: 1,
            reminder_time: '07:30',
            mochi_tips_enabled: 1,
            theme_mode: 'light',
            onboarding_completed: 0,
            last_workout_mood: 'Vừa sức',
            created_at: now,
            updated_at: now,
          });
          await seedWelcomeUserData(userId, finalName);
        }
      } catch (err) {
        if (isDuplicateKeyError(err)) {
          throw new HttpError(409, 'Email này đã được đăng ký. Bạn hãy thử đăng nhập nhé!');
        }
        throw err;
      }

      const token = await createAuthSession(userId);
      const user = await getUserById(userId);
      if (!user) {
        throw new Error('Failed to load registered user');
      }
      return buildAuthBundle(user, token, normalizedDate);
    },

    async loginWithCredentials(params) {
      const normalizedDate = normalizeDateKey(params.todayDateKey);
      const { email, password } = validateLoginInput(params.email, params.password);

      const user = await cols.users.findOne({ email }, { projection: { _id: 0 } });
      if (!user || !user.password_hash || !(await verifyPassword(password, user.password_hash))) {
        throw new HttpError(401, 'Email hoặc mật khẩu chưa đúng.');
      }

      const token = await createAuthSession(user.id);
      return buildAuthBundle(user, token, normalizedDate);
    },

    async logoutSession(token) {
      if (token) {
        await cols.authSessions.deleteOne({ token });
      }
    },

    async updateProfile(userId, body, todayDateKey) {
      const user = await getUserById(userId);
      if (!user) {
        throw new HttpError(404, 'Không tìm thấy tài khoản.');
      }
      const normalizedDate = normalizeDateKey(todayDateKey);
      const parsed = parseProfileUpdate(user, body);

      const setFields: Partial<UserDoc> = {};
      if (parsed.displayName !== undefined) setFields.display_name = parsed.displayName;
      if (parsed.goal !== undefined) setFields.goal = parsed.goal;
      if (parsed.weeklyFrequency !== undefined) setFields.weekly_frequency = parsed.weeklyFrequency;
      if (parsed.sessionMinutes !== undefined) setFields.session_minutes = parsed.sessionMinutes;
      if (parsed.reminderEnabled !== undefined) {
        setFields.reminder_enabled = parsed.reminderEnabled ? 1 : 0;
      }
      if (parsed.reminderTime !== undefined) setFields.reminder_time = parsed.reminderTime;
      if (parsed.mochiTipsEnabled !== undefined) {
        setFields.mochi_tips_enabled = parsed.mochiTipsEnabled ? 1 : 0;
      }
      if (parsed.themeMode !== undefined) setFields.theme_mode = parsed.themeMode;
      if (parsed.onboardingCompleted !== undefined) {
        setFields.onboarding_completed = parsed.onboardingCompleted ? 1 : 0;
      }

      const now = new Date().toISOString();
      if (Object.keys(setFields).length > 0) {
        setFields.updated_at = now;
        await cols.users.updateOne({ id: user.id }, { $set: setFields });
      }

      if (parsed.becameOnboarded) {
        await insertNotificationDoc({
          id: `notif_onboard_${crypto.randomUUID()}`,
          userId: user.id,
          title: 'Lộ trình SakuraGym đã sẵn sàng!',
          body: `Chào ${parsed.nextDisplayName}! Mèo Mochi đã lưu mục tiêu "${parsed.nextGoal}" với lịch ${parsed.nextWeeklyFrequency} buổi/tuần cho bạn.`,
          icon: 'spa',
          accent: 'blush',
          isRead: false,
          createdAt: now,
        });
      }

      const updatedUser = (await getUserById(user.id))!;
      return {
        authUser: mapAuthUser(updatedUser),
        userState: await buildUserState(updatedUser, normalizedDate),
        notifications: await listNotificationsForUser(user.id),
      };
    },

    async resetJourney(userId, todayDateKey) {
      const user = await getUserById(userId);
      if (!user) {
        throw new HttpError(404, 'Không tìm thấy tài khoản.');
      }
      const normalizedDate = normalizeDateKey(todayDateKey);
      const now = new Date().toISOString();

      await Promise.all([
        cols.users.updateOne(
          { id: userId },
          {
            $set: {
              onboarding_completed: 0,
              last_workout_mood: 'Vừa sức',
              updated_at: now,
            },
          }
        ),
        cols.workoutSessions.deleteMany({ user_id: userId }),
        cols.dailyCompletions.deleteMany({ user_id: userId }),
        cols.notifications.deleteMany({ user_id: userId }),
      ]);

      await insertNotificationDoc({
        id: `notif_reset_${crypto.randomUUID()}`,
        userId,
        title: 'Đã làm mới hành trình tập luyện',
        body: 'Mọi thống kê đã được đưa về vạch xuất phát. Mèo Mochi sẵn sàng bắt đầu lại thật nhẹ nhàng cùng bạn!',
        icon: 'refresh',
        accent: 'mist',
        isRead: false,
        createdAt: now,
      });

      const updatedUser = (await getUserById(userId))!;
      return {
        userState: await buildUserState(updatedUser, normalizedDate),
        sessions: [],
        notifications: await listNotificationsForUser(userId),
      };
    },

    async listExercises(userId) {
      return listExercisesForUser(userId);
    },

    async createExercise(userId, body) {
      const parsed = parseCreateExerciseInput(body);
      const id = `custom_${crypto.randomUUID()}`;
      const createdAt = new Date().toISOString();

      const doc: ExerciseDoc = {
        id,
        owner_id: userId,
        name: parsed.name,
        muscle_group: parsed.group,
        group_label: parsed.groupLabel,
        level: 'Tự tạo',
        icon: parsed.icon,
        summary_line: parsed.summaryLine,
        today_meta: parsed.todayMeta,
        description: parsed.description,
        sets: parsed.sets,
        reps_label: parsed.repsLabel,
        rest_seconds: parsed.restSeconds,
        hero_image: parsed.heroImage,
        muscle_image: parsed.muscleImage,
        target_muscles: parsed.targetMuscles,
        steps: parsed.steps,
        mochi_tip: parsed.mochiTip,
        in_today_workout: false,
        in_library: true,
        sort_order: 1_000_000,
        created_at: createdAt,
      };

      await cols.exercises.insertOne(doc);
      return mapExerciseDoc(doc);
    },

    async deleteExercise(userId, exerciseId) {
      const existing = await cols.exercises.findOne(
        { id: exerciseId },
        { projection: { _id: 0, id: 1, owner_id: 1 } }
      );
      if (!existing) {
        throw new HttpError(404, 'Không tìm thấy bài tập.');
      }
      if (!existing.owner_id || existing.owner_id !== userId) {
        throw new HttpError(403, 'Bạn chỉ có thể xoá bài tập do chính mình tạo.');
      }

      await Promise.all([
        cols.exercises.deleteOne({ id: exerciseId, owner_id: userId }),
        cols.userFavorites.deleteMany({ exercise_id: exerciseId }),
        cols.dailyCompletions.deleteMany({ exercise_id: exerciseId }),
      ]);
    },

    async toggleFavorite(userId, exerciseId) {
      const user = await getUserById(userId);
      if (!user) {
        throw new HttpError(404, 'Không tìm thấy tài khoản.');
      }
      const exercise = await getExerciseForUser(exerciseId, userId);
      if (!exercise) {
        throw new HttpError(404, 'Không tìm thấy bài tập.');
      }

      const deleted = await cols.userFavorites.deleteOne({
        user_id: userId,
        exercise_id: exerciseId,
      });
      if (deleted.deletedCount === 0) {
        await cols.userFavorites.updateOne(
          { user_id: userId, exercise_id: exerciseId },
          {
            $setOnInsert: {
              user_id: userId,
              exercise_id: exerciseId,
              created_at: new Date().toISOString(),
            },
          },
          { upsert: true }
        );
      }

      const updated = await buildUserState(user);
      return { favoriteExerciseIds: updated.favoriteExerciseIds };
    },

    async toggleTodayExercise(userId, exerciseId, dateKey) {
      const user = await getUserById(userId);
      if (!user) {
        throw new HttpError(404, 'Không tìm thấy tài khoản.');
      }
      const normalizedDate = normalizeDateKey(dateKey);
      const exercise = await getExerciseForUser(exerciseId, userId);
      if (!exercise) {
        throw new HttpError(404, 'Không tìm thấy bài tập.');
      }

      const deleted = await cols.dailyCompletions.deleteOne({
        user_id: userId,
        date_key: normalizedDate,
        exercise_id: exerciseId,
      });
      if (deleted.deletedCount === 0) {
        await cols.dailyCompletions.updateOne(
          { user_id: userId, date_key: normalizedDate, exercise_id: exerciseId },
          {
            $setOnInsert: {
              user_id: userId,
              date_key: normalizedDate,
              exercise_id: exerciseId,
              completed_at: new Date().toISOString(),
            },
          },
          { upsert: true }
        );
      }

      const updated = await buildUserState(user, normalizedDate);
      return { completedTodayIds: updated.completedTodayIds };
    },

    async listSessions(userId, month) {
      const validatedMonth = validateSessionsMonth(month);
      return listSessionsForUser(userId, validatedMonth);
    },

    async createSession(userId, body) {
      const parsed = parseCreateSessionInput(body);
      const sessionId = `sess_${crypto.randomUUID()}`;
      const now = new Date().toISOString();

      const sessionDoc: WorkoutSessionDoc = {
        id: sessionId,
        user_id: userId,
        workout_title: parsed.workoutTitle,
        duration_minutes: parsed.durationMinutes,
        completed_exercises: parsed.completedExercises,
        total_exercises: parsed.totalExercises,
        exercise_ids: parsed.exerciseIds,
        mood: parsed.mood,
        date_key: parsed.dateKey,
        created_at: now,
      };
      await cols.workoutSessions.insertOne(sessionDoc);

      if (parsed.exerciseIds.length > 0) {
        const accessibleExercises = await cols.exercises
          .find(
            {
              id: { $in: parsed.exerciseIds },
              $or: [{ owner_id: null }, { owner_id: userId }],
            },
            { projection: { _id: 0, id: 1 } }
          )
          .toArray();

        if (accessibleExercises.length > 0) {
          await cols.dailyCompletions.bulkWrite(
            accessibleExercises.map((ex) => ({
              updateOne: {
                filter: { user_id: userId, date_key: parsed.dateKey, exercise_id: ex.id },
                update: {
                  $setOnInsert: {
                    user_id: userId,
                    date_key: parsed.dateKey,
                    exercise_id: ex.id,
                    completed_at: now,
                  },
                },
                upsert: true,
              },
            })),
            { ordered: false }
          );
        }
      }

      const refreshedUser = await cols.users.findOneAndUpdate(
        { id: userId },
        { $set: { last_workout_mood: parsed.mood, updated_at: now } },
        { returnDocument: 'after', projection: { _id: 0 } }
      );
      if (!refreshedUser) {
        throw new HttpError(404, 'Không tìm thấy người dùng.');
      }

      const intermediateState = await buildUserState(refreshedUser, parsed.dateKey);

      const milestoneTime = new Date(
        Math.max(Date.now() + 1, Date.parse(now) + 1)
      ).toISOString();

      const milestoneCandidates: Array<{
        idPrefix: string;
        title: string;
        body: string;
        icon: string;
        accent: NotificationAccent;
      }> = [];

      if (intermediateState.totalSessions === 1) {
        milestoneCandidates.push({
          idPrefix: 'notif_first',
          title: 'Hoàn thành buổi tập đầu tiên!',
          body: 'Chúc mừng bạn đã mở khóa cột mốc đầu tiên cùng mèo Mochi. Cứ giữ nhịp nhẹ nhàng mỗi ngày nhé!',
          icon: 'celebration',
          accent: 'tertiary',
        });
      }
      if (intermediateState.streakDays >= 7) {
        milestoneCandidates.push({
          idPrefix: 'notif_streak7',
          title: 'Mở khóa huy hiệu: Chuỗi 7 ngày bền bỉ!',
          body: 'Bạn đã duy trì chuỗi 7 ngày liên tiếp rồi. Mèo Mochi tự hào về sự kiên trì của bạn lắm!',
          icon: 'local_fire_department',
          accent: 'tertiary',
        });
      }
      if (intermediateState.totalMinutes >= 100) {
        milestoneCandidates.push({
          idPrefix: 'notif_100m',
          title: 'Cột mốc mới: 100 phút vận động!',
          body: 'Bạn đã tích lũy đủ 100 phút chăm sóc bản thân cùng SakuraGym!',
          icon: 'military_tech',
          accent: 'mist',
        });
      }

      const existingMilestoneTitles =
        milestoneCandidates.length > 0
          ? new Set(
              (
                await cols.notifications
                  .find(
                    {
                      user_id: userId,
                      title: { $in: milestoneCandidates.map((m) => m.title) },
                    },
                    { projection: { _id: 0, title: 1 } }
                  )
                  .toArray()
              ).map((d) => d.title)
            )
          : new Set<string>();

      const notificationDocs: NotificationDoc[] = [
        {
          id: `notif_done_${crypto.randomUUID()}`,
          user_id: userId,
          title: `Hoàn thành: ${parsed.workoutTitle}`,
          body: `Tuyệt lắm ${refreshedUser.display_name}! Bạn đã hoàn thành ${parsed.completedExercises}/${parsed.totalExercises} bài tập trong ${parsed.durationMinutes} phút (${parsed.mood}).`,
          icon: 'check_circle',
          accent: 'blush',
          is_read: false,
          created_at: now,
        },
        ...milestoneCandidates
          .filter((m) => !existingMilestoneTitles.has(m.title))
          .map((m) => ({
            id: `${m.idPrefix}_${crypto.randomUUID()}`,
            user_id: userId,
            title: m.title,
            body: m.body,
            icon: m.icon,
            accent: m.accent,
            is_read: false,
            created_at: milestoneTime,
          })),
      ];

      await cols.notifications.insertMany(notificationDocs);

      const notifications = await listNotificationsForUser(userId);
      return {
        session: mapSessionDoc(sessionDoc),
        userState: {
          ...intermediateState,
          unreadNotificationIds: notifications
            .filter((n) => !n.isRead)
            .map((n) => n.id),
        },
        notifications,
      };
    },

    async deleteSession(userId, sessionId, todayDateKey) {
      const user = await getUserById(userId);
      if (!user) {
        throw new HttpError(404, 'Không tìm thấy tài khoản.');
      }
      const normalizedDate = normalizeDateKey(todayDateKey);
      const res = await cols.workoutSessions.deleteOne({ id: sessionId, user_id: userId });
      if (res.deletedCount === 0) {
        throw new HttpError(404, 'Không tìm thấy buổi tập.');
      }
      return {
        userState: await buildUserState(user, normalizedDate),
      };
    },

    async listNotifications(userId) {
      const [notifications, unreadNotificationIds] = await Promise.all([
        listNotificationsForUser(userId),
        getUnreadNotificationIds(userId),
      ]);
      return { notifications, unreadNotificationIds };
    },

    async markNotificationRead(userId, notificationId) {
      const updated = await cols.notifications.findOneAndUpdate(
        { id: notificationId, user_id: userId },
        { $set: { is_read: true } },
        { returnDocument: 'after', projection: { _id: 0 } }
      );
      if (!updated) {
        throw new HttpError(404, 'Không tìm thấy thông báo.');
      }
      return {
        notification: mapNotificationDoc(updated),
        unreadNotificationIds: await getUnreadNotificationIds(userId),
      };
    },

    async markAllNotificationsRead(userId) {
      await cols.notifications.updateMany(
        { user_id: userId, is_read: false },
        { $set: { is_read: true } }
      );
    },

    async deleteNotification(userId, notificationId) {
      const res = await cols.notifications.deleteOne({ id: notificationId, user_id: userId });
      if (res.deletedCount === 0) {
        throw new HttpError(404, 'Không tìm thấy thông báo.');
      }
      return {
        unreadNotificationIds: await getUnreadNotificationIds(userId),
      };
    },

    async listChatMessages(userId) {
      return listChatMessagesForUser(userId);
    },

    async clearChatMessages(user) {
      const now = new Date().toISOString();
      await cols.chatMessages.deleteMany({ user_id: user.id });
      await insertChatMessageDoc({
        id: `chat_welcome_${crypto.randomUUID()}`,
        userId: user.id,
        role: 'mochi',
        text: `Chào ${user.display_name}! Mình đã làm mới cuộc trò chuyện rồi nè. Hôm nay bạn muốn Mochi hỗ trợ bài tập hay tư thế nào?`,
        isError: false,
        createdAt: now,
      });
      return listChatMessagesForUser(user.id);
    },

    async insertChatMessage(params) {
      return insertChatMessageDoc(params);
    },

    async getMochiContext(userId, todayDateKey) {
      const user = await getUserById(userId);
      if (!user) {
        throw new HttpError(404, 'Không tìm thấy tài khoản.');
      }
      const normalizedDate = normalizeDateKey(todayDateKey);
      const [userState, exercises, allSessions, history] = await Promise.all([
        buildUserState(user, normalizedDate),
        listExercisesForUser(user.id),
        listSessionsForUser(user.id),
        listChatMessagesForUser(user.id),
      ]);
      return {
        userState,
        exercises,
        recentSessions: allSessions.slice(0, 5),
        history,
      };
    },
  };
}
