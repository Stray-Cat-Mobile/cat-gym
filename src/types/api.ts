export type MuscleGroupKey = 'all' | 'lower' | 'upper' | 'core' | 'stretch';
export type GoalOption = 'Giữ dáng nhẹ nhàng' | 'Tăng sức bền' | 'Thư giãn cơ thể';
export type MoodOption = 'Nhẹ nhàng' | 'Vừa sức' | 'Hơi mệt';

export interface AuthUserSummary {
  id: string;
  email: string | null;
  displayName: string;
  isGuest: boolean;
  createdAt: string;
}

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

export interface Exercise {
  id: string;
  name: string;
  group: Exclude<MuscleGroupKey, 'all'>;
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
  inTodayWorkout?: boolean;
  inLibrary?: boolean;
  isCustom?: boolean;
}

export interface WorkoutSession {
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

export interface AppNotification {
  id: string;
  title: string;
  timeLabel: string;
  body: string;
  icon: string;
  accent: 'blush' | 'tertiary' | 'mist';
  isRead: boolean;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'mochi';
  text: string;
  isError?: boolean;
  createdAt?: string;
}

export interface SakuraUserState {
  displayName: string;
  goal: GoalOption;
  weeklyFrequency: number;
  sessionMinutes: number;
  reminderEnabled: boolean;
  reminderTime: string;
  mochiTipsEnabled: boolean;
  themeMode: 'light' | 'dark';
  onboardingCompleted: boolean;
  streakDays: number;
  totalMinutes: number;
  totalSessions: number;
  favoriteExerciseIds: string[];
  completedTodayIds: string[];
  completedDates: string[];
  unreadNotificationIds: string[];
  lastWorkoutMood: MoodOption;
  createdAt?: string;
}

export type AiMode = 'gemini' | 'local-coach';

export interface BootstrapResponse {
  sessionToken: string;
  authUser: AuthUserSummary;
  userState: SakuraUserState;
  exercises: Exercise[];
  sessions: WorkoutSession[];
  notifications: AppNotification[];
  chatMessages: ChatMessage[];
  aiMode: AiMode;
  aiConfigured: boolean;
  todayDateKey: string;
}

export interface AuthResponse {
  sessionToken: string;
  authUser: AuthUserSummary;
  userState: SakuraUserState;
  exercises: Exercise[];
  sessions: WorkoutSession[];
  notifications: AppNotification[];
  chatMessages: ChatMessage[];
}

export interface CreateExercisePayload {
  name: string;
  group: Exclude<MuscleGroupKey, 'all'>;
  sets: number;
  repsLabel: string;
  restSeconds: number;
  description: string;
  mochiTip?: string;
}

export interface CreateSessionPayload {
  workoutTitle: string;
  durationMinutes: number;
  completedExercises: number;
  totalExercises: number;
  exerciseIds: string[];
  mood: MoodOption;
  dateKey?: string;
}

export interface UpdateProfilePayload {
  displayName?: string;
  goal?: GoalOption;
  weeklyFrequency?: number;
  sessionMinutes?: number;
  reminderEnabled?: boolean;
  reminderTime?: string;
  mochiTipsEnabled?: boolean;
  themeMode?: 'light' | 'dark';
  onboardingCompleted?: boolean;
}
