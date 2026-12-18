import { CUSTOM_EXERCISE_LIMITS } from '../src/utils/workoutLogic.ts';
import {
  HttpError,
  normalizeAndValidateEmail,
  validatePasswordInput,
} from './auth.ts';
import {
  DATE_KEY_REGEX,
  GROUP_META,
  normalizeDateKey,
  TIME_REGEX,
  VALID_GOALS,
  VALID_GROUPS,
  VALID_MOODS,
  VALID_THEMES,
  type AuthUserDto,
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
  type UserStateDto,
  type WorkoutSessionDto,
} from './db.ts';

export type {
  AuthUserDto,
  ChatMessageDto,
  ExerciseDto,
  ExerciseStep,
  GoalOption,
  MoodOption,
  MuscleGroup,
  NotificationAccent,
  NotificationDto,
  TargetMuscle,
  ThemeMode,
  UserRow,
  UserStateDto,
  WorkoutSessionDto,
};

export type StoreDbType = 'sqlite' | 'mongodb';

export interface AuthSessionBundle {
  user: UserRow;
  token: string;
  authUser: AuthUserDto;
  userState: UserStateDto;
  exercises: ExerciseDto[];
  sessions: WorkoutSessionDto[];
  notifications: NotificationDto[];
  chatMessages: ChatMessageDto[];
}

export interface RegisterOrUpgradeParams {
  token: string | null;
  email: unknown;
  password: unknown;
  displayName?: unknown;
  todayDateKey: string;
}

export interface LoginWithCredentialsParams {
  email: unknown;
  password: unknown;
  todayDateKey: string;
}

export interface InsertChatMessageParams {
  id: string;
  userId: string;
  role: 'user' | 'mochi';
  text: string;
  isError?: boolean;
  createdAt?: string;
}

export interface MochiContextData {
  userState: UserStateDto;
  exercises: ExerciseDto[];
  recentSessions: WorkoutSessionDto[];
  history: ChatMessageDto[];
}

export interface AppStore {
  readonly dbType: StoreDbType;
  close(): Promise<void> | void;
  bootstrap(token: string | null, todayDateKey: string): Promise<AuthSessionBundle>;
  resolveAuthenticatedUser(
    token: string | null
  ): Promise<{ user: UserRow; token: string } | null>;
  registerOrUpgradeUser(params: RegisterOrUpgradeParams): Promise<AuthSessionBundle>;
  loginWithCredentials(params: LoginWithCredentialsParams): Promise<AuthSessionBundle>;
  logoutSession(token: string | null): Promise<void>;
  updateProfile(
    userId: string,
    body: Record<string, unknown>,
    todayDateKey: string
  ): Promise<{
    authUser: AuthUserDto;
    userState: UserStateDto;
    notifications: NotificationDto[];
  }>;
  resetJourney(
    userId: string,
    todayDateKey: string
  ): Promise<{
    userState: UserStateDto;
    sessions: WorkoutSessionDto[];
    notifications: NotificationDto[];
  }>;
  listExercises(userId: string | null): Promise<ExerciseDto[]>;
  createExercise(userId: string, body: Record<string, unknown>): Promise<ExerciseDto>;
  deleteExercise(userId: string, exerciseId: string): Promise<void>;
  toggleFavorite(
    userId: string,
    exerciseId: string
  ): Promise<{ favoriteExerciseIds: string[] }>;
  toggleTodayExercise(
    userId: string,
    exerciseId: string,
    dateKey: string
  ): Promise<{ completedTodayIds: string[] }>;
  listSessions(userId: string, month?: string): Promise<WorkoutSessionDto[]>;
  createSession(
    userId: string,
    body: Record<string, unknown>
  ): Promise<{
    session: WorkoutSessionDto;
    userState: UserStateDto;
    notifications: NotificationDto[];
  }>;
  deleteSession(
    userId: string,
    sessionId: string,
    todayDateKey: string
  ): Promise<{ userState: UserStateDto }>;
  listNotifications(userId: string): Promise<{
    notifications: NotificationDto[];
    unreadNotificationIds: string[];
  }>;
  markNotificationRead(
    userId: string,
    notificationId: string
  ): Promise<{
    notification: NotificationDto;
    unreadNotificationIds: string[];
  }>;
  markAllNotificationsRead(userId: string): Promise<void>;
  deleteNotification(
    userId: string,
    notificationId: string
  ): Promise<{ unreadNotificationIds: string[] }>;
  listChatMessages(userId: string): Promise<ChatMessageDto[]>;
  clearChatMessages(user: UserRow): Promise<ChatMessageDto[]>;
  insertChatMessage(params: InsertChatMessageParams): Promise<ChatMessageDto>;
  getMochiContext(userId: string, todayDateKey?: string): Promise<MochiContextData>;
}

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function validateRegisterInput(params: {
  email: unknown;
  password: unknown;
  displayName?: unknown;
}): { email: string; password: string; nextDisplayName?: string } {
  const email = normalizeAndValidateEmail(params.email);
  const password = validatePasswordInput(params.password);

  let nextDisplayName: string | undefined;
  if (params.displayName !== undefined) {
    if (typeof params.displayName !== 'string') {
      throw new HttpError(400, 'Tên hiển thị không hợp lệ.');
    }
    const trimmed = params.displayName.trim();
    if (trimmed.length > 0) {
      if (trimmed.length > 80) {
        throw new HttpError(400, 'Tên hiển thị tối đa 80 ký tự.');
      }
      nextDisplayName = trimmed;
    }
  }

  return { email, password, nextDisplayName };
}

export function validateLoginInput(
  rawEmail: unknown,
  rawPassword: unknown
): { email: string; password: string } {
  if (typeof rawEmail !== 'string' || typeof rawPassword !== 'string') {
    throw new HttpError(400, 'Vui lòng nhập đầy đủ email và mật khẩu.');
  }
  const email = rawEmail.trim().toLowerCase();
  const password = rawPassword;
  if (!email || !password) {
    throw new HttpError(400, 'Vui lòng nhập đầy đủ email và mật khẩu.');
  }
  return { email, password };
}

export interface ParsedProfileUpdate {
  displayName?: string;
  goal?: GoalOption;
  weeklyFrequency?: number;
  sessionMinutes?: number;
  reminderEnabled?: boolean;
  reminderTime?: string;
  mochiTipsEnabled?: boolean;
  themeMode?: ThemeMode;
  onboardingCompleted?: boolean;
  nextDisplayName: string;
  nextGoal: GoalOption;
  nextWeeklyFrequency: number;
  becameOnboarded: boolean;
}

export function parseProfileUpdate(
  user: UserRow,
  body: Record<string, unknown>
): ParsedProfileUpdate {
  const parsed: ParsedProfileUpdate = {
    nextDisplayName: user.display_name,
    nextGoal: user.goal,
    nextWeeklyFrequency: user.weekly_frequency,
    becameOnboarded: false,
  };

  if (body.displayName !== undefined) {
    if (typeof body.displayName !== 'string') {
      throw new HttpError(400, 'Tên hiển thị không hợp lệ.');
    }
    const trimmed = body.displayName.trim();
    if (trimmed.length < 1 || trimmed.length > 80) {
      throw new HttpError(400, 'Tên hiển thị cần từ 1 đến 80 ký tự.');
    }
    parsed.displayName = trimmed;
    parsed.nextDisplayName = trimmed;
  }

  if (body.goal !== undefined) {
    if (typeof body.goal !== 'string' || !VALID_GOALS.has(body.goal as GoalOption)) {
      throw new HttpError(400, 'Mục tiêu tập luyện không hợp lệ.');
    }
    parsed.goal = body.goal as GoalOption;
    parsed.nextGoal = parsed.goal;
  }

  if (body.weeklyFrequency !== undefined) {
    if (
      typeof body.weeklyFrequency !== 'number' ||
      !Number.isInteger(body.weeklyFrequency) ||
      body.weeklyFrequency < 1 ||
      body.weeklyFrequency > 7
    ) {
      throw new HttpError(400, 'Số buổi tập mỗi tuần phải từ 1 đến 7.');
    }
    parsed.weeklyFrequency = body.weeklyFrequency;
    parsed.nextWeeklyFrequency = body.weeklyFrequency;
  }

  if (body.sessionMinutes !== undefined) {
    if (
      typeof body.sessionMinutes !== 'number' ||
      !Number.isInteger(body.sessionMinutes) ||
      body.sessionMinutes < 5 ||
      body.sessionMinutes > 120
    ) {
      throw new HttpError(400, 'Thời lượng mỗi buổi phải từ 5 đến 120 phút.');
    }
    parsed.sessionMinutes = body.sessionMinutes;
  }

  if (body.reminderEnabled !== undefined) {
    if (typeof body.reminderEnabled !== 'boolean') {
      throw new HttpError(400, 'Cài đặt nhắc nhở không hợp lệ.');
    }
    parsed.reminderEnabled = body.reminderEnabled;
  }

  if (body.reminderTime !== undefined) {
    if (typeof body.reminderTime !== 'string' || !TIME_REGEX.test(body.reminderTime)) {
      throw new HttpError(400, 'Giờ nhắc nhở phải theo định dạng HH:MM.');
    }
    parsed.reminderTime = body.reminderTime;
  }

  if (body.mochiTipsEnabled !== undefined) {
    if (typeof body.mochiTipsEnabled !== 'boolean') {
      throw new HttpError(400, 'Cài đặt gợi ý Mochi không hợp lệ.');
    }
    parsed.mochiTipsEnabled = body.mochiTipsEnabled;
  }

  if (body.themeMode !== undefined) {
    if (typeof body.themeMode !== 'string' || !VALID_THEMES.has(body.themeMode as ThemeMode)) {
      throw new HttpError(400, 'Giao diện phải là light hoặc dark.');
    }
    parsed.themeMode = body.themeMode as ThemeMode;
  }

  if (body.onboardingCompleted !== undefined) {
    if (typeof body.onboardingCompleted !== 'boolean') {
      throw new HttpError(400, 'Trạng thái hoàn thành onboarding không hợp lệ.');
    }
    parsed.becameOnboarded = !user.onboarding_completed && body.onboardingCompleted;
    parsed.onboardingCompleted = body.onboardingCompleted;
  }

  return parsed;
}

export interface ParsedCreateExercise {
  name: string;
  group: MuscleGroup;
  groupLabel: string;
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
}

export function parseCreateExerciseInput(body: Record<string, unknown>): ParsedCreateExercise {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (
    name.length < CUSTOM_EXERCISE_LIMITS.minNameLength ||
    name.length > CUSTOM_EXERCISE_LIMITS.maxNameLength
  ) {
    throw new HttpError(
      400,
      `Tên bài tập cần từ ${CUSTOM_EXERCISE_LIMITS.minNameLength} đến ${CUSTOM_EXERCISE_LIMITS.maxNameLength} ký tự.`
    );
  }

  if (typeof body.group !== 'string' || !VALID_GROUPS.has(body.group as MuscleGroup)) {
    throw new HttpError(400, 'Nhóm cơ không hợp lệ.');
  }
  const group = body.group as MuscleGroup;

  if (
    typeof body.sets !== 'number' ||
    !Number.isInteger(body.sets) ||
    body.sets < CUSTOM_EXERCISE_LIMITS.minSets ||
    body.sets > CUSTOM_EXERCISE_LIMITS.maxSets
  ) {
    throw new HttpError(
      400,
      `Số hiệp phải từ ${CUSTOM_EXERCISE_LIMITS.minSets} đến ${CUSTOM_EXERCISE_LIMITS.maxSets}.`
    );
  }

  const repsLabel = typeof body.repsLabel === 'string' ? body.repsLabel.trim() : '';
  if (
    repsLabel.length < CUSTOM_EXERCISE_LIMITS.minRepsLength ||
    repsLabel.length > CUSTOM_EXERCISE_LIMITS.maxRepsLength
  ) {
    throw new HttpError(
      400,
      `Số lần / thời lượng mỗi hiệp cần từ ${CUSTOM_EXERCISE_LIMITS.minRepsLength} đến ${CUSTOM_EXERCISE_LIMITS.maxRepsLength} ký tự.`
    );
  }

  if (
    typeof body.restSeconds !== 'number' ||
    !Number.isInteger(body.restSeconds) ||
    body.restSeconds < CUSTOM_EXERCISE_LIMITS.minRestSeconds ||
    body.restSeconds > CUSTOM_EXERCISE_LIMITS.maxRestSeconds
  ) {
    throw new HttpError(
      400,
      `Thời gian nghỉ phải từ ${CUSTOM_EXERCISE_LIMITS.minRestSeconds} đến ${CUSTOM_EXERCISE_LIMITS.maxRestSeconds} giây.`
    );
  }

  const description = typeof body.description === 'string' ? body.description.trim() : '';
  if (
    description.length < CUSTOM_EXERCISE_LIMITS.minDescriptionLength ||
    description.length > CUSTOM_EXERCISE_LIMITS.maxDescriptionLength
  ) {
    throw new HttpError(
      400,
      `Mô tả bài tập cần từ ${CUSTOM_EXERCISE_LIMITS.minDescriptionLength} đến ${CUSTOM_EXERCISE_LIMITS.maxDescriptionLength} ký tự.`
    );
  }

  let mochiTip =
    'Hãy lắng nghe cơ thể, giữ nhịp thở đều và tập chậm rãi theo sức của mình nhé!';
  if (body.mochiTip !== undefined) {
    if (typeof body.mochiTip !== 'string') {
      throw new HttpError(400, 'Lời khuyên Mochi không hợp lệ.');
    }
    const trimmedTip = body.mochiTip.trim();
    if (trimmedTip.length > CUSTOM_EXERCISE_LIMITS.maxMochiTipLength) {
      throw new HttpError(
        400,
        `Lời khuyên Mochi tối đa ${CUSTOM_EXERCISE_LIMITS.maxMochiTipLength} ký tự.`
      );
    }
    if (trimmedTip.length > 0) {
      mochiTip = trimmedTip;
    }
  }

  const meta = GROUP_META[group];
  const summaryLine = `${meta.label} • ${body.sets} hiệp × ${repsLabel}`;
  const todayMeta = `${body.sets} hiệp × ${repsLabel} • Nghỉ ${body.restSeconds} giây`;
  const targetMuscles: TargetMuscle[] = [
    { name: meta.label, role: 'Tác động chính', isPrimary: true },
    { name: 'Cơ lõi hỗ trợ', role: 'Giữ thăng bằng', isPrimary: false },
  ];
  const steps: ExerciseStep[] = [
    {
      stepNumber: 1,
      title: 'Chuẩn bị tư thế',
      description: 'Vào tư thế thoải mái, thả lỏng vai và hít thở đều trước khi bắt đầu.',
    },
    {
      stepNumber: 2,
      title: `Thực hiện ${name}`,
      description,
    },
    {
      stepNumber: 3,
      title: 'Nghỉ giữa hiệp',
      description: `Hoàn thành ${repsLabel}, nghỉ ${body.restSeconds} giây rồi tiếp tục hiệp tiếp theo.`,
    },
  ];

  return {
    name,
    group,
    groupLabel: meta.label,
    icon: meta.icon,
    summaryLine,
    todayMeta,
    description,
    sets: body.sets,
    repsLabel,
    restSeconds: body.restSeconds,
    heroImage: meta.heroImage,
    muscleImage: meta.muscleImage,
    targetMuscles,
    steps,
    mochiTip,
  };
}

export interface ParsedCreateSession {
  workoutTitle: string;
  durationMinutes: number;
  completedExercises: number;
  totalExercises: number;
  exerciseIds: string[];
  mood: MoodOption;
  dateKey: string;
}

export function parseCreateSessionInput(body: Record<string, unknown>): ParsedCreateSession {
  const workoutTitle = typeof body.workoutTitle === 'string' ? body.workoutTitle.trim() : '';
  if (workoutTitle.length < 1 || workoutTitle.length > 100) {
    throw new HttpError(400, 'Tên buổi tập cần từ 1 đến 100 ký tự.');
  }

  if (
    typeof body.durationMinutes !== 'number' ||
    !Number.isInteger(body.durationMinutes) ||
    body.durationMinutes < 1 ||
    body.durationMinutes > 180
  ) {
    throw new HttpError(400, 'Thời lượng buổi tập phải từ 1 đến 180 phút.');
  }

  if (
    typeof body.totalExercises !== 'number' ||
    !Number.isInteger(body.totalExercises) ||
    body.totalExercises < 1 ||
    body.totalExercises > 30
  ) {
    throw new HttpError(400, 'Tổng số bài tập không hợp lệ.');
  }

  if (
    typeof body.completedExercises !== 'number' ||
    !Number.isInteger(body.completedExercises) ||
    body.completedExercises < 0 ||
    body.completedExercises > body.totalExercises
  ) {
    throw new HttpError(400, 'Số bài đã hoàn thành không hợp lệ.');
  }

  if (typeof body.mood !== 'string' || !VALID_MOODS.has(body.mood as MoodOption)) {
    throw new HttpError(400, 'Cảm nhận sau tập không hợp lệ.');
  }
  const mood = body.mood as MoodOption;

  const rawExerciseIds = body.exerciseIds ?? [];
  if (!Array.isArray(rawExerciseIds) || rawExerciseIds.length > 30) {
    throw new HttpError(400, 'Danh sách bài tập không hợp lệ.');
  }
  const exerciseIds: string[] = [];
  for (const item of rawExerciseIds) {
    if (typeof item !== 'string' || item.length === 0 || item.length > 128) {
      throw new HttpError(400, 'Mã bài tập trong danh sách không hợp lệ.');
    }
    if (!exerciseIds.includes(item)) {
      exerciseIds.push(item);
    }
  }

  if (
    body.dateKey !== undefined &&
    (typeof body.dateKey !== 'string' || !DATE_KEY_REGEX.test(body.dateKey))
  ) {
    throw new HttpError(400, 'dateKey phải có định dạng YYYY-MM-DD.');
  }
  const dateKey = normalizeDateKey(body.dateKey);

  return {
    workoutTitle,
    durationMinutes: body.durationMinutes,
    completedExercises: body.completedExercises,
    totalExercises: body.totalExercises,
    exerciseIds,
    mood,
    dateKey,
  };
}

export function validateSessionsMonth(month: unknown): string | undefined {
  if (month === undefined) return undefined;
  if (typeof month !== 'string' || !/^\d{4}-\d{2}$/.test(month)) {
    throw new HttpError(400, 'Tham số month phải có định dạng YYYY-MM.');
  }
  return month;
}
