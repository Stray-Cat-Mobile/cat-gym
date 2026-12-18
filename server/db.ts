import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { EXERCISES } from '../src/data/sakuraData.ts';
import type { Exercise } from '../src/types/api.ts';

export type MuscleGroup = 'lower' | 'upper' | 'core' | 'stretch';
export type GoalOption = 'Giữ dáng nhẹ nhàng' | 'Tăng sức bền' | 'Thư giãn cơ thể';
export type MoodOption = 'Nhẹ nhàng' | 'Vừa sức' | 'Hơi mệt';
export type ThemeMode = 'light' | 'dark';
export type NotificationAccent = 'blush' | 'tertiary' | 'mist';

export interface TargetMuscle {
  name: string;
  role: string;
  isPrimary: boolean;
}

export interface ExerciseStep {
  stepNumber: number;
  title: string;
  description: string;
}

export interface ExerciseDto {
  id: string;
  name: string;
  group: MuscleGroup;
  groupLabel: string;
  level: string;
  icon: string;
  summaryLine: string;
  todayMeta: string;
  description: string;
  sets: number;
  repsLabel: string;
  restSeconds: number;
  heroImage: string;
  muscleImage: string;
  targetMuscles: TargetMuscle[];
  steps: ExerciseStep[];
  mochiTip: string;
  inTodayWorkout: boolean;
  inLibrary: boolean;
  isCustom: boolean;
}

export interface AuthUserDto {
  id: string;
  email: string | null;
  displayName: string;
  isGuest: boolean;
  createdAt: string;
}

export interface UserStateDto {
  displayName: string;
  goal: GoalOption;
  weeklyFrequency: number;
  sessionMinutes: number;
  reminderEnabled: boolean;
  reminderTime: string;
  mochiTipsEnabled: boolean;
  themeMode: ThemeMode;
  onboardingCompleted: boolean;
  streakDays: number;
  totalMinutes: number;
  totalSessions: number;
  favoriteExerciseIds: string[];
  completedTodayIds: string[];
  completedDates: string[];
  unreadNotificationIds: string[];
  lastWorkoutMood: MoodOption;
  createdAt: string;
}

export interface WorkoutSessionDto {
  id: string;
  workoutTitle: string;
  durationMinutes: number;
  completedExercises: number;
  totalExercises: number;
  exerciseIds: string[];
  mood: MoodOption;
  dateKey: string;
  createdAt: string;
}

export interface NotificationDto {
  id: string;
  title: string;
  timeLabel: string;
  body: string;
  icon: string;
  accent: NotificationAccent;
  isRead: boolean;
  createdAt: string;
}

export interface ChatMessageDto {
  id: string;
  role: 'user' | 'mochi';
  text: string;
  isError: boolean;
  createdAt: string;
}

export interface UserRow {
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

export const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
export const VALID_GOALS = new Set<GoalOption>([
  'Giữ dáng nhẹ nhàng',
  'Tăng sức bền',
  'Thư giãn cơ thể',
]);
export const VALID_MOODS = new Set<MoodOption>(['Nhẹ nhàng', 'Vừa sức', 'Hơi mệt']);
export const VALID_THEMES = new Set<ThemeMode>(['light', 'dark']);
export const VALID_GROUPS = new Set<MuscleGroup>(['lower', 'upper', 'core', 'stretch']);

export const GROUP_META: Record<
  MuscleGroup,
  { label: string; icon: string; heroImage: string; muscleImage: string }
> = {
  lower: {
    label: 'Mông & Đùi',
    icon: 'directions_walk',
    heroImage: '/src/assets/images/mochi_squat_1796808169455.jpg',
    muscleImage: '/src/assets/images/muscle_squat_1796808170353.jpg',
  },
  upper: {
    label: 'Tay & Vai',
    icon: 'fitness_center',
    heroImage: '/src/assets/images/mochi_coach_1796808168332.jpg',
    muscleImage: '/src/assets/images/muscle_squat_1796808170353.jpg',
  },
  core: {
    label: 'Bụng & Lưng',
    icon: 'accessibility_new',
    heroImage: '/src/assets/images/mochi_coach_1796808168332.jpg',
    muscleImage: '/src/assets/images/muscle_squat_1796808170353.jpg',
  },
  stretch: {
    label: 'Giãn cơ',
    icon: 'spa',
    heroImage: '/src/assets/images/mochi_celebrate_1796808171633.jpg',
    muscleImage: '/src/assets/images/muscle_squat_1796808170353.jpg',
  },
};

export type BuiltInExerciseSeed = Exercise;
export const BUILTIN_EXERCISES: BuiltInExerciseSeed[] = EXERCISES;

export function formatLocalDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function normalizeDateKey(input: unknown, fallback: Date = new Date()): string {
  if (typeof input === 'string' && DATE_KEY_REGEX.test(input.trim())) {
    return input.trim();
  }
  return formatLocalDateKey(fallback);
}

function parseDateKeyToEpochDay(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

export function computeStreakDays(
  completedDates: string[],
  referenceDateKey: string = formatLocalDateKey()
): number {
  if (completedDates.length === 0) return 0;
  const refDay = parseDateKeyToEpochDay(referenceDateKey);
  const daySet = new Set(
    completedDates
      .filter((d) => DATE_KEY_REGEX.test(d))
      .map(parseDateKeyToEpochDay)
      .filter((day) => day <= refDay)
  );

  let cursor: number;
  if (daySet.has(refDay)) {
    cursor = refDay;
  } else if (daySet.has(refDay - 1)) {
    cursor = refDay - 1;
  } else {
    return 0;
  }

  let streak = 0;
  while (daySet.has(cursor)) {
    streak += 1;
    cursor -= 1;
  }
  return streak;
}

export function formatRelativeTimeVi(isoTimestamp: string, now: Date = new Date()): string {
  const createdMs = Date.parse(isoTimestamp);
  if (Number.isNaN(createdMs)) {
    return 'Vừa xong';
  }
  const diffMs = Math.max(0, now.getTime() - createdMs);
  const diffMinutes = Math.floor(diffMs / 60_000);
  if (diffMinutes < 1) return 'Vừa xong';
  if (diffMinutes < 60) return `${diffMinutes} phút trước`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Hôm qua';
  if (diffDays < 7) return `${diffDays} ngày trước`;
  const d = new Date(createdMs);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function openDatabase(dbPath?: string): DatabaseSync {
  const resolvedPath =
    dbPath ?? (process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'sakuragym.db'));

  const isMemory = resolvedPath === ':memory:';
  if (!isMemory) {
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  }

  const db = new DatabaseSync(resolvedPath);
  if (!isMemory) {
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA busy_timeout = 5000;');
  }
  db.exec('PRAGMA foreign_keys = ON;');

  initSchema(db);
  seedBuiltInExercises(db);
  return db;
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE,
      password_hash TEXT,
      is_guest INTEGER NOT NULL DEFAULT 1,
      display_name TEXT NOT NULL DEFAULT 'Linh',
      goal TEXT NOT NULL DEFAULT 'Giữ dáng nhẹ nhàng',
      weekly_frequency INTEGER NOT NULL DEFAULT 4,
      session_minutes INTEGER NOT NULL DEFAULT 15,
      reminder_enabled INTEGER NOT NULL DEFAULT 1,
      reminder_time TEXT NOT NULL DEFAULT '07:30',
      mochi_tips_enabled INTEGER NOT NULL DEFAULT 1,
      theme_mode TEXT NOT NULL DEFAULT 'light',
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      last_workout_mood TEXT NOT NULL DEFAULT 'Vừa sức',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS exercises (
      id TEXT PRIMARY KEY,
      owner_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      muscle_group TEXT NOT NULL,
      group_label TEXT NOT NULL,
      level TEXT NOT NULL,
      icon TEXT NOT NULL,
      summary_line TEXT NOT NULL,
      today_meta TEXT NOT NULL,
      description TEXT NOT NULL,
      sets INTEGER NOT NULL,
      reps_label TEXT NOT NULL,
      rest_seconds INTEGER NOT NULL,
      hero_image TEXT NOT NULL,
      muscle_image TEXT NOT NULL,
      target_muscles_json TEXT NOT NULL,
      steps_json TEXT NOT NULL,
      mochi_tip TEXT NOT NULL,
      in_today_workout INTEGER NOT NULL DEFAULT 0,
      in_library INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_favorites (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, exercise_id)
    );

    CREATE TABLE IF NOT EXISTS daily_exercise_completions (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date_key TEXT NOT NULL,
      exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
      completed_at TEXT NOT NULL,
      PRIMARY KEY (user_id, date_key, exercise_id)
    );

    CREATE TABLE IF NOT EXISTS workout_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      workout_title TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL,
      completed_exercises INTEGER NOT NULL,
      total_exercises INTEGER NOT NULL,
      exercise_ids_json TEXT NOT NULL DEFAULT '[]',
      mood TEXT NOT NULL,
      date_key TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      icon TEXT NOT NULL,
      accent TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      text TEXT NOT NULL,
      is_error INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_exercises_owner ON exercises(owner_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_user_date ON workout_sessions(user_id, date_key);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_chat_messages_user ON chat_messages(user_id, created_at);
  `);
}

function seedBuiltInExercises(db: DatabaseSync): void {
  const insertStmt = db.prepare(`
    INSERT INTO exercises (
      id, owner_id, name, muscle_group, group_label, level, icon,
      summary_line, today_meta, description, sets, reps_label, rest_seconds,
      hero_image, muscle_image, target_muscles_json, steps_json, mochi_tip,
      in_today_workout, in_library, created_at
    ) VALUES (
      ?, NULL, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?
    )
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      muscle_group = excluded.muscle_group,
      group_label = excluded.group_label,
      level = excluded.level,
      icon = excluded.icon,
      summary_line = excluded.summary_line,
      today_meta = excluded.today_meta,
      description = excluded.description,
      sets = excluded.sets,
      reps_label = excluded.reps_label,
      rest_seconds = excluded.rest_seconds,
      hero_image = excluded.hero_image,
      muscle_image = excluded.muscle_image,
      target_muscles_json = excluded.target_muscles_json,
      steps_json = excluded.steps_json,
      mochi_tip = excluded.mochi_tip,
      in_today_workout = excluded.in_today_workout,
      in_library = excluded.in_library
    WHERE exercises.owner_id IS NULL
  `);

  const seededAt = '2026-01-01T00:00:00.000Z';
  db.exec('BEGIN');
  try {
    for (const ex of BUILTIN_EXERCISES) {
      insertStmt.run(
        ex.id,
        ex.name,
        ex.group,
        ex.groupLabel,
        ex.level,
        ex.icon,
        ex.summaryLine,
        ex.todayMeta,
        ex.description,
        ex.sets,
        ex.repsLabel,
        ex.restSeconds,
        ex.heroImage,
        ex.muscleImage,
        JSON.stringify(ex.targetMuscles),
        JSON.stringify(ex.steps),
        ex.mochiTip,
        ex.inTodayWorkout ? 1 : 0,
        ex.inLibrary ? 1 : 0,
        seededAt
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function mapAuthUser(user: UserRow): AuthUserDto {
  return {
    id: user.id,
    email: user.email ?? null,
    displayName: user.display_name,
    isGuest: Boolean(user.is_guest),
    createdAt: user.created_at,
  };
}

interface RawExerciseRow {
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
  target_muscles_json: string;
  steps_json: string;
  mochi_tip: string;
  in_today_workout: number;
  in_library: number;
}

export function mapExerciseRow(row: RawExerciseRow): ExerciseDto {
  return {
    id: row.id,
    name: row.name,
    group: row.muscle_group,
    groupLabel: row.group_label,
    level: row.level,
    icon: row.icon,
    summaryLine: row.summary_line,
    todayMeta: row.today_meta,
    description: row.description,
    sets: row.sets,
    repsLabel: row.reps_label,
    restSeconds: row.rest_seconds,
    heroImage: row.hero_image,
    muscleImage: row.muscle_image,
    targetMuscles: JSON.parse(row.target_muscles_json) as TargetMuscle[],
    steps: JSON.parse(row.steps_json) as ExerciseStep[],
    mochiTip: row.mochi_tip,
    inTodayWorkout: Boolean(row.in_today_workout),
    inLibrary: Boolean(row.in_library),
    isCustom: Boolean(row.owner_id),
  };
}

export function getUserById(db: DatabaseSync, userId: string): UserRow | null {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as UserRow | undefined;
  return row ?? null;
}

export function listExercisesForUser(db: DatabaseSync, userId: string | null): ExerciseDto[] {
  const rows = (
    userId
      ? db
          .prepare(
            `SELECT * FROM exercises
             WHERE owner_id IS NULL OR owner_id = ?
             ORDER BY CASE WHEN owner_id IS NULL THEN 0 ELSE 1 END, rowid ASC`
          )
          .all(userId)
      : db.prepare('SELECT * FROM exercises WHERE owner_id IS NULL ORDER BY rowid ASC').all()
  ) as unknown as RawExerciseRow[];

  return rows.map(mapExerciseRow);
}

export function getExerciseForUser(
  db: DatabaseSync,
  exerciseId: string,
  userId: string
): RawExerciseRow | null {
  const row = db
    .prepare('SELECT * FROM exercises WHERE id = ? AND (owner_id IS NULL OR owner_id = ?)')
    .get(exerciseId, userId) as RawExerciseRow | undefined;
  return row ?? null;
}

export function getFavoriteIds(db: DatabaseSync, userId: string): string[] {
  const rows = db
    .prepare('SELECT exercise_id FROM user_favorites WHERE user_id = ? ORDER BY created_at ASC')
    .all(userId) as Array<{ exercise_id: string }>;
  return rows.map((r) => r.exercise_id);
}

export function getCompletedTodayIds(
  db: DatabaseSync,
  userId: string,
  dateKey: string
): string[] {
  const rows = db
    .prepare(
      `SELECT exercise_id FROM daily_exercise_completions
       WHERE user_id = ? AND date_key = ?
       ORDER BY completed_at ASC`
    )
    .all(userId, dateKey) as Array<{ exercise_id: string }>;
  return rows.map((r) => r.exercise_id);
}

export function getCompletedDates(db: DatabaseSync, userId: string): string[] {
  const rows = db
    .prepare('SELECT DISTINCT date_key FROM workout_sessions WHERE user_id = ? ORDER BY date_key ASC')
    .all(userId) as Array<{ date_key: string }>;
  return rows.map((r) => r.date_key);
}

export function listSessionsForUser(
  db: DatabaseSync,
  userId: string,
  month?: string
): WorkoutSessionDto[] {
  const rows = (
    month
      ? db
          .prepare(
            `SELECT * FROM workout_sessions
             WHERE user_id = ? AND date_key LIKE ?
             ORDER BY date_key DESC, created_at DESC, rowid DESC`
          )
          .all(userId, `${month}-%`)
      : db
          .prepare(
            `SELECT * FROM workout_sessions
             WHERE user_id = ?
             ORDER BY date_key DESC, created_at DESC, rowid DESC`
          )
          .all(userId)
  ) as Array<{
    id: string;
    workout_title: string;
    duration_minutes: number;
    completed_exercises: number;
    total_exercises: number;
    exercise_ids_json: string;
    mood: MoodOption;
    date_key: string;
    created_at: string;
  }>;

  return rows.map((row) => ({
    id: row.id,
    workoutTitle: row.workout_title,
    durationMinutes: row.duration_minutes,
    completedExercises: row.completed_exercises,
    totalExercises: row.total_exercises,
    exerciseIds: JSON.parse(row.exercise_ids_json || '[]') as string[],
    mood: row.mood,
    dateKey: row.date_key,
    createdAt: row.created_at,
  }));
}

export function listNotificationsForUser(db: DatabaseSync, userId: string): NotificationDto[] {
  const rows = db
    .prepare(
      `SELECT * FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC, rowid DESC`
    )
    .all(userId) as Array<{
    id: string;
    title: string;
    body: string;
    icon: string;
    accent: NotificationAccent;
    is_read: number;
    created_at: string;
  }>;

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    timeLabel: formatRelativeTimeVi(row.created_at),
    body: row.body,
    icon: row.icon,
    accent: row.accent,
    isRead: Boolean(row.is_read),
    createdAt: row.created_at,
  }));
}

export function getUnreadNotificationIds(db: DatabaseSync, userId: string): string[] {
  const rows = db
    .prepare(
      `SELECT id FROM notifications
       WHERE user_id = ? AND is_read = 0
       ORDER BY created_at DESC, rowid DESC`
    )
    .all(userId) as Array<{ id: string }>;
  return rows.map((r) => r.id);
}

export function listChatMessagesForUser(db: DatabaseSync, userId: string): ChatMessageDto[] {
  const rows = db
    .prepare(
      `SELECT * FROM chat_messages
       WHERE user_id = ?
       ORDER BY created_at ASC, rowid ASC`
    )
    .all(userId) as Array<{
    id: string;
    role: 'user' | 'mochi';
    text: string;
    is_error: number;
    created_at: string;
  }>;

  return rows.map((row) => ({
    id: row.id,
    role: row.role,
    text: row.text,
    isError: Boolean(row.is_error),
    createdAt: row.created_at,
  }));
}

export function buildUserState(
  db: DatabaseSync,
  user: UserRow,
  todayDateKey: string = formatLocalDateKey()
): UserStateDto {
  const stats = db
    .prepare(
      `SELECT COUNT(*) AS totalSessions, COALESCE(SUM(duration_minutes), 0) AS totalMinutes
       FROM workout_sessions
       WHERE user_id = ?`
    )
    .get(user.id) as { totalSessions: number; totalMinutes: number };

  const completedDates = getCompletedDates(db, user.id);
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
    totalMinutes: Number(stats.totalMinutes ?? 0),
    totalSessions: Number(stats.totalSessions ?? 0),
    favoriteExerciseIds: getFavoriteIds(db, user.id),
    completedTodayIds: getCompletedTodayIds(db, user.id, todayDateKey),
    completedDates,
    unreadNotificationIds: getUnreadNotificationIds(db, user.id),
    lastWorkoutMood: user.last_workout_mood,
    createdAt: user.created_at,
  };
}

export function insertNotification(
  db: DatabaseSync,
  params: {
    id: string;
    userId: string;
    title: string;
    body: string;
    icon: string;
    accent: NotificationAccent;
    isRead?: boolean;
    createdAt?: string;
  }
): NotificationDto {
  const createdAt = params.createdAt ?? new Date().toISOString();
  const isRead = params.isRead ? 1 : 0;
  db.prepare(
    `INSERT INTO notifications (id, user_id, title, body, icon, accent, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(params.id, params.userId, params.title, params.body, params.icon, params.accent, isRead, createdAt);

  return {
    id: params.id,
    title: params.title,
    timeLabel: formatRelativeTimeVi(createdAt),
    body: params.body,
    icon: params.icon,
    accent: params.accent,
    isRead: Boolean(isRead),
    createdAt,
  };
}

export function insertChatMessage(
  db: DatabaseSync,
  params: {
    id: string;
    userId: string;
    role: 'user' | 'mochi';
    text: string;
    isError?: boolean;
    createdAt?: string;
  }
): ChatMessageDto {
  const createdAt = params.createdAt ?? new Date().toISOString();
  const isError = params.isError ? 1 : 0;
  db.prepare(
    `INSERT INTO chat_messages (id, user_id, role, text, is_error, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(params.id, params.userId, params.role, params.text, isError, createdAt);

  return {
    id: params.id,
    role: params.role,
    text: params.text,
    isError: Boolean(isError),
    createdAt,
  };
}
