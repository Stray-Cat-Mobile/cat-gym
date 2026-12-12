import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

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

const SAKURA_IMAGES = {
  mochiCoach: '/src/assets/images/mochi_coach_1796808168332.jpg',
  mochiSquat: '/src/assets/images/mochi_squat_1796808169455.jpg',
  muscleSquat: '/src/assets/images/muscle_squat_1796808170353.jpg',
  mochiCelebrate: '/src/assets/images/mochi_celebrate_1796808171633.jpg',
} as const;

export interface BuiltInExerciseSeed {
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
}

export const BUILTIN_EXERCISES: BuiltInExerciseSeed[] = [
  {
    id: 'warmup-joints',
    name: 'Khởi động xoay khớp',
    group: 'stretch',
    groupLabel: 'Giãn cơ',
    level: 'Người mới',
    icon: 'self_improvement',
    summaryLine: 'Giãn cơ • 2 phút làm ấm',
    todayMeta: '2 phút • Làm ấm cơ thể',
    description:
      'Làm nóng nhẹ nhàng cổ tay, vai, hông và cổ chân để cơ thể sẵn sàng trước khi bắt đầu buổi tập.',
    sets: 1,
    repsLabel: '2 phút',
    restSeconds: 15,
    heroImage: SAKURA_IMAGES.mochiCoach,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Khớp vai & Hông', role: 'Làm ấm linh hoạt', isPrimary: true },
      { name: 'Cổ chân & Đầu gối', role: 'Tăng tuần hoàn', isPrimary: true },
      { name: 'Cột sống', role: 'Hỗ trợ thả lỏng', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Xoay vai và cổ tay',
        description:
          'Đứng thả lỏng, xoay tròn khớp vai chậm rãi 10 vòng ra sau rồi đổi chiều nhẹ nhàng.',
      },
      {
        stepNumber: 2,
        title: 'Xoay hông nhịp nhàng',
        description:
          'Đặt hai tay lên hông, xoay vòng tròn đều đặn để đánh thức vùng thắt lưng và khớp hông.',
      },
      {
        stepNumber: 3,
        title: 'Nâng gối tại chỗ',
        description:
          'Đi bộ nhẹ tại chỗ trong 30 giây, kết hợp hít thở sâu bằng mũi và thở ra chậm bằng miệng.',
      },
    ],
    mochiTip:
      'Khởi động kỹ giúp cơ thể ấm lên êm ái và hạn chế mỏi khớp cho người mới bắt đầu đó!',
    inTodayWorkout: true,
    inLibrary: false,
  },
  // Lower (4 library exercises)
  {
    id: 'bodyweight-squat',
    name: 'Squat không tạ',
    group: 'lower',
    groupLabel: 'Mông & Đùi',
    level: 'Người mới',
    icon: 'accessibility_new',
    summaryLine: 'Mông & Đùi • 3 hiệp × 12 lần',
    todayMeta: '3 hiệp × 12 lần • Nghỉ 45 giây',
    description:
      'Động tác nền tảng giúp làm khỏe cơ đùi, cơ mông và giữ thăng bằng tốt hơn mà không cần dụng cụ.',
    sets: 3,
    repsLabel: '12 lần',
    restSeconds: 45,
    heroImage: SAKURA_IMAGES.mochiSquat,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Cơ đùi trước', role: 'Tác động chính', isPrimary: true },
      { name: 'Cơ mông', role: 'Tác động chính', isPrimary: true },
      { name: 'Đùi sau & Bụng', role: 'Hỗ trợ thăng bằng', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Chuẩn bị tư thế đứng',
        description:
          'Đứng thẳng thoải mái, hai chân mở rộng bằng vai và mũi chân hơi hướng nhẹ ra ngoài.',
      },
      {
        stepNumber: 2,
        title: 'Hạ hông chậm rãi',
        description:
          'Hít vào, đẩy hông ra sau và gập gối từ từ như đang ngồi xuống ghế, giữ lưng thẳng.',
      },
      {
        stepNumber: 3,
        title: 'Đứng lên và thở ra',
        description:
          'Thở ra đều, dồn lực vào gót chân để nâng người đứng thẳng dậy nhẹ nhàng.',
      },
    ],
    mochiTip:
      'Hãy nhìn thẳng về phía trước và giữ đầu gối mở theo hướng mũi chân. Không cần xuống quá sâu ngay từ ngày đầu đâu nhé!',
    inTodayWorkout: true,
    inLibrary: true,
  },
  {
    id: 'glute-bridge',
    name: 'Nâng hông cơ bản',
    group: 'lower',
    groupLabel: 'Mông & Đùi',
    level: 'Người mới',
    icon: 'airline_seat_legroom_extra',
    summaryLine: 'Mông & Đùi • 3 hiệp × 12 lần',
    todayMeta: '3 hiệp × 12 lần • Nghỉ 45 giây',
    description:
      'Bài tập nằm thảm êm ái giúp kích hoạt cơ mông, giảm áp lực lên đầu gối và cải thiện dáng đứng.',
    sets: 3,
    repsLabel: '12 lần',
    restSeconds: 45,
    heroImage: SAKURA_IMAGES.mochiSquat,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Cơ mông lớn', role: 'Tác động chính', isPrimary: true },
      { name: 'Cơ đùi sau', role: 'Tác động chính', isPrimary: true },
      { name: 'Lưng dưới & Bụng', role: 'Hỗ trợ ổn định', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Nằm ngửa gập gối',
        description:
          'Nằm thoải mái trên thảm, gập hai đầu gối và đặt bàn chân vững vàng rộng bằng hông.',
      },
      {
        stepNumber: 2,
        title: 'Siết mông đẩy hông lên',
        description:
          'Thở ra, nhấn gót chân xuống thảm và nâng hông lên đến khi vai, hông và gối tạo thành đường thẳng.',
      },
      {
        stepNumber: 3,
        title: 'Giữ nhịp rồi hạ chậm',
        description:
          'Giữ 1 giây ở điểm cao nhất, sau đó hít vào và hạ lưng xuống thảm từ từ có kiểm soát.',
      },
    ],
    mochiTip:
      'Đừng võng lưng quá cao nhé — chỉ cần cảm nhận cơ mông siết nhẹ khi nâng lên là chuẩn bài rồi!',
    inTodayWorkout: true,
    inLibrary: true,
  },
  {
    id: 'reverse-lunge',
    name: 'Bước lùi nhún nhẹ',
    group: 'lower',
    groupLabel: 'Mông & Đùi',
    level: 'Người mới',
    icon: 'directions_walk',
    summaryLine: 'Mông & Đùi • 3 hiệp × 10 mỗi bên',
    todayMeta: '3 hiệp × 10 mỗi bên • Nghỉ 45 giây',
    description:
      'Bước lùi nhẹ nhàng giúp rèn thăng bằng, săn chắc đùi mông mà ít gây áp lực lên đầu gối trước.',
    sets: 3,
    repsLabel: '10 mỗi bên',
    restSeconds: 45,
    heroImage: SAKURA_IMAGES.mochiSquat,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Cơ mông & Đùi trước', role: 'Tác động chính', isPrimary: true },
      { name: 'Cơ đùi sau', role: 'Hỗ trợ ổn định', isPrimary: true },
      { name: 'Cơ lõi', role: 'Giữ thăng bằng', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Đứng thẳng hai chân song song',
        description:
          'Chống nhẹ hai tay lên hông hoặc cạnh ghế để giữ thăng bằng thoải mái.',
      },
      {
        stepNumber: 2,
        title: 'Bước một chân ra sau',
        description:
          'Hít vào, bước chân phải ra sau và hạ nhẹ gối xuống vừa tầm, giữ thân trên thẳng.',
      },
      {
        stepNumber: 3,
        title: 'Thu chân về và đổi bên',
        description:
          'Thở ra, đạp gót chân trước đứng lên và thu chân sau về vị trí ban đầu.',
      },
    ],
    mochiTip:
      'Bạn có thể đặt tay tựa nhẹ vào lưng ghế trong những buổi đầu để bước lùi thật vững vàng nhé!',
    inTodayWorkout: false,
    inLibrary: true,
  },
  {
    id: 'calf-raise',
    name: 'Nhón gót đứng tại chỗ',
    group: 'lower',
    groupLabel: 'Mông & Đùi',
    level: 'Người mới',
    icon: 'sprint',
    summaryLine: 'Mông & Đùi • 3 hiệp × 15 lần',
    todayMeta: '3 hiệp × 15 lần • Nghỉ 30 giây',
    description:
      'Động tác đơn giản giúp làm thon gọn bắp chân, tăng độ vững cổ chân và hỗ trợ lưu thông máu.',
    sets: 3,
    repsLabel: '15 lần',
    restSeconds: 30,
    heroImage: SAKURA_IMAGES.mochiSquat,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Cơ bắp chân', role: 'Tác động chính', isPrimary: true },
      { name: 'Khớp cổ chân', role: 'Tăng độ vững', isPrimary: true },
      { name: 'Bàn chân', role: 'Hỗ trợ giữ nhịp', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Đứng gần tường hoặc ghế',
        description:
          'Đứng thẳng, hai chân rộng bằng hông và đặt nhẹ đầu ngón tay lên tường để giữ cân bằng.',
      },
      {
        stepNumber: 2,
        title: 'Nhón gót nâng người lên',
        description:
          'Thở ra, từ từ nhấc gót chân lên cao nhất có thể và siết nhẹ bắp chân trong 1 giây.',
      },
      {
        stepNumber: 3,
        title: 'Hạ gót chậm rãi',
        description:
          'Hít vào, hạ gót chân xuống sàn có kiểm soát, không thả rơi nhanh.',
      },
    ],
    mochiTip:
      'Lên nhanh 1 nhịp và hạ xuống chậm 2 nhịp sẽ giúp bắp chân săn chắc mà không bị chuột rút!',
    inTodayWorkout: false,
    inLibrary: true,
  },
  // Upper (4 library exercises)
  {
    id: 'light-shoulder-press',
    name: 'Đẩy vai tạ nhỏ',
    group: 'upper',
    groupLabel: 'Tay & Vai',
    level: 'Người mới',
    icon: 'fitness_center',
    summaryLine: 'Tay & Vai • 3 hiệp × 10 lần',
    todayMeta: '3 hiệp × 10 lần • Nghỉ 45 giây',
    description:
      'Dùng cặp tạ nhẹ 1–2kg hoặc hai chai nước để làm săn chắc bờ vai và cánh tay một cách dịu nhẹ.',
    sets: 3,
    repsLabel: '10 lần',
    restSeconds: 45,
    heroImage: SAKURA_IMAGES.mochiCoach,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Cơ vai trước & giữa', role: 'Tác động chính', isPrimary: true },
      { name: 'Cơ tay sau', role: 'Tác động chính', isPrimary: true },
      { name: 'Cơ bụng sâu', role: 'Hỗ trợ giữ lưng', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Nâng tạ ngang tai',
        description:
          'Đứng hoặc ngồi thẳng lưng, cầm tạ nhẹ ngang tầm vai, khuỷu tay hơi hướng nhẹ về trước.',
      },
      {
        stepNumber: 2,
        title: 'Đẩy thẳng lên trần',
        description:
          'Thở ra đều, đẩy hai tay hướng thẳng lên trên nhưng không khóa cứng khớp khuỷu tay.',
      },
      {
        stepNumber: 3,
        title: 'Hạ về vị trí ban đầu',
        description:
          'Hít vào và hạ tạ xuống chậm rãi ngang tầm tai, giữ vai thư giãn không rụt cổ.',
      },
    ],
    mochiTip:
      'Chọn mức tạ thật vừa tay hoặc chai nước nhỏ 500ml để làm quen nhịp thở trước nhé!',
    inTodayWorkout: false,
    inLibrary: true,
  },
  {
    id: 'wall-pushup',
    name: 'Chống đẩy tường',
    group: 'upper',
    groupLabel: 'Tay & Vai',
    level: 'Người mới',
    icon: 'front_hand',
    summaryLine: 'Tay & Vai • 3 hiệp × 10 lần',
    todayMeta: '3 hiệp × 10 lần • Nghỉ 45 giây',
    description:
      'Phiên bản chống đẩy cực kỳ thân thiện với cổ tay và vai, giúp tăng lực thân trên không gây áp lực.',
    sets: 3,
    repsLabel: '10 lần',
    restSeconds: 45,
    heroImage: SAKURA_IMAGES.mochiCoach,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Cơ ngực', role: 'Tác động chính', isPrimary: true },
      { name: 'Vai & Tay sau', role: 'Tác động chính', isPrimary: true },
      { name: 'Cơ lõi', role: 'Giữ thân thẳng', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Đặt tay lên tường',
        description:
          'Đứng cách tường một sải tay, đặt hai lòng bàn tay ngang vai và giữ người thành đường thẳng.',
      },
      {
        stepNumber: 2,
        title: 'Gập khuỷu tay hướng vào tường',
        description:
          'Hít vào, từ từ đưa ngực tiến gần về phía tường trong khi giữ gót chân bám chắc sàn.',
      },
      {
        stepNumber: 3,
        title: 'Đẩy người trở lại',
        description:
          'Thở ra, dùng lực lòng bàn tay đẩy người nhẹ nhàng về tư thế đứng ban đầu.',
      },
    ],
    mochiTip:
      'Muốn nhẹ hơn thì bước chân gần tường thêm một chút, muốn thử thách hơn thì lùi chân ra sau nhé!',
    inTodayWorkout: false,
    inLibrary: true,
  },
  {
    id: 'bicep-curl-light',
    name: 'Cuốn tay trước tạ nhỏ',
    group: 'upper',
    groupLabel: 'Tay & Vai',
    level: 'Người mới',
    icon: 'exercise',
    summaryLine: 'Tay & Vai • 3 hiệp × 12 lần',
    todayMeta: '3 hiệp × 12 lần • Nghỉ 40 giây',
    description:
      'Làm săn chắc bắp tay trước bằng chuyển động gập khuỷu tay chậm rãi, rất dễ kiểm soát cho người mới.',
    sets: 3,
    repsLabel: '12 lần',
    restSeconds: 40,
    heroImage: SAKURA_IMAGES.mochiCoach,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Cơ tay trước', role: 'Tác động chính', isPrimary: true },
      { name: 'Cẳng tay', role: 'Hỗ trợ cầm nắm', isPrimary: false },
      { name: 'Vai trước', role: 'Ổn định cánh tay', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Thả lỏng vai, giữ khuỷu tay sát sườn',
        description:
          'Đứng thẳng cầm hai tạ nhỏ hoặc chai nước, lòng bàn tay hướng về phía trước.',
      },
      {
        stepNumber: 2,
        title: 'Gập khuỷu tay cuốn tạ lên',
        description:
          'Thở ra, nâng cẳng tay lên gần vai trong khi giữ phần bắp tay trên cố định.',
      },
      {
        stepNumber: 3,
        title: 'Hạ tay xuống chậm rãi',
        description:
          'Hít vào và duỗi tay xuống có kiểm soát để cơ tay trước làm việc trọn vẹn.',
      },
    ],
    mochiTip:
      'Đừng đung đưa lưng khi nâng nhé — giữ người đứng yên sẽ giúp cánh tay thon gọn hiệu quả hơn nhiều!',
    inTodayWorkout: false,
    inLibrary: true,
  },
  {
    id: 'tricep-kickback-light',
    name: 'Duỗi tay sau nhẹ nhàng',
    group: 'upper',
    groupLabel: 'Tay & Vai',
    level: 'Người mới',
    icon: 'sports_gymnastics',
    summaryLine: 'Tay & Vai • 3 hiệp × 10 lần',
    todayMeta: '3 hiệp × 10 lần • Nghỉ 40 giây',
    description:
      'Bài tập tập trung vào vùng mặt sau cánh tay giúp tay gọn gàng và vai khỏe hơn mỗi ngày.',
    sets: 3,
    repsLabel: '10 lần',
    restSeconds: 40,
    heroImage: SAKURA_IMAGES.mochiCoach,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Cơ tay sau', role: 'Tác động chính', isPrimary: true },
      { name: 'Vai sau', role: 'Hỗ trợ ổn định', isPrimary: false },
      { name: 'Cơ lưng giữa', role: 'Giữ tư thế thẳng', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Hơi gập hông giữ lưng phẳng',
        description:
          'Gập nhẹ gối, nghiêng người về trước một chút và kéo hai khuỷu tay sát bên thân.',
      },
      {
        stepNumber: 2,
        title: 'Duỗi thẳng cẳng tay ra sau',
        description:
          'Thở ra, duỗi cẳng tay thẳng về phía sau và cảm nhận vùng tay sau siết nhẹ.',
      },
      {
        stepNumber: 3,
        title: 'Thu tay về góc vuông',
        description:
          'Hít vào, gập khuỷu tay trở lại 90 độ thật chậm mà không thả rơi.',
      },
    ],
    mochiTip:
      'Có thể tập từng tay một với chai nước nhỏ nếu muốn giữ lưng thoải mái hơn nha!',
    inTodayWorkout: false,
    inLibrary: true,
  },
  // Core (4 library exercises)
  {
    id: 'cat-cow',
    name: 'Tư thế Mèo – Bò',
    group: 'core',
    groupLabel: 'Bụng & Lưng',
    level: 'Người mới',
    icon: 'pets',
    summaryLine: 'Bụng & Lưng • 2 hiệp × 8 nhịp',
    todayMeta: '2 hiệp × 8 nhịp • Nghỉ 30 giây',
    description:
      'Động tác yêu thích nhất của mèo Mochi giúp giải tỏa căng thẳng cột sống và kết nối hơi thở.',
    sets: 2,
    repsLabel: '8 nhịp',
    restSeconds: 30,
    heroImage: SAKURA_IMAGES.mochiCoach,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Cột sống & Lưng giữa', role: 'Tác động chính', isPrimary: true },
      { name: 'Cơ bụng nhẹ', role: 'Tác động chính', isPrimary: true },
      { name: 'Cổ & Vai', role: 'Thư giãn áp lực', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Chống bốn điểm trên thảm',
        description:
          'Đặt cổ tay thẳng dưới vai và đầu gối thẳng dưới hông, lưng giữ phẳng tự nhiên.',
      },
      {
        stepNumber: 2,
        title: 'Hít vào mở ngực (Tư thế Bò)',
        description:
          'Hạ nhẹ bụng xuống, ngẩng cằm vừa phải và mở rộng lồng ngực trong nhịp hít vào sâu.',
      },
      {
        stepNumber: 3,
        title: 'Thở ra cong lưng (Tư thế Mèo)',
        description:
          'Thu nhẹ bụng vào, đẩy lưng cong tròn lên như chú mèo vươn vai và cúi đầu thư giãn.',
      },
    ],
    mochiTip:
      'Hãy di chuyển chậm theo đúng nhịp hít thở của riêng bạn, đừng vội vàng nha!',
    inTodayWorkout: false,
    inLibrary: true,
  },
  {
    id: 'slow-crunch',
    name: 'Gập bụng chậm',
    group: 'core',
    groupLabel: 'Bụng & Lưng',
    level: 'Người mới',
    icon: 'self_improvement',
    summaryLine: 'Bụng & Lưng • 3 hiệp × 10 lần',
    todayMeta: '3 hiệp × 10 lần • Nghỉ 45 giây',
    description:
      'Động tác gập bụng biên độ nhỏ tập trung kiểm soát cơ lõi, hoàn toàn không gây đau cổ.',
    sets: 3,
    repsLabel: '10 lần',
    restSeconds: 45,
    heroImage: SAKURA_IMAGES.mochiSquat,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Cơ bụng trên', role: 'Tác động chính', isPrimary: true },
      { name: 'Cơ lõi sâu', role: 'Tác động chính', isPrimary: true },
      { name: 'Lưng dưới', role: 'Áp sát bảo vệ', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Nằm ngửa, đặt tay nhẹ sau đầu',
        description:
          'Gập gối đặt chân trên sàn, chạm nhẹ đầu ngón tay sau tai và mở rộng khuỷu tay.',
      },
      {
        stepNumber: 2,
        title: 'Thở ra nhấc nhẹ vai',
        description:
          'Siết nhẹ cơ bụng để nhấc phần vai rời thảm khoảng vài centimet, mắt nhìn chéo lên trần.',
      },
      {
        stepNumber: 3,
        title: 'Hạ vai xuống êm ái',
        description:
          'Hít vào và hạ vai trở lại thảm thật chậm, giữ cổ luôn thả lỏng.',
      },
    ],
    mochiTip:
      'Tưởng tượng có một trái đào nhỏ giữa cằm và ngực để tránh gập cổ quá sát nhé!',
    inTodayWorkout: false,
    inLibrary: true,
  },
  {
    id: 'bird-dog',
    name: 'Giữ thăng bằng Tay – Chân',
    group: 'core',
    groupLabel: 'Bụng & Lưng',
    level: 'Người mới',
    icon: 'balance',
    summaryLine: 'Bụng & Lưng • 2 hiệp × 8 mỗi bên',
    todayMeta: '2 hiệp × 8 mỗi bên • Nghỉ 35 giây',
    description:
      'Động tác duỗi tay chân đối xứng trên thảm giúp tăng cường cơ lõi sâu và bảo vệ cột sống thắt lưng.',
    sets: 2,
    repsLabel: '8 mỗi bên',
    restSeconds: 35,
    heroImage: SAKURA_IMAGES.mochiCoach,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Cơ lõi sâu', role: 'Tác động chính', isPrimary: true },
      { name: 'Cơ lưng dưới & Mông', role: 'Ổn định cột sống', isPrimary: true },
      { name: 'Cơ vai', role: 'Giữ trụ vững', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Vào tư thế chống bốn điểm',
        description:
          'Hai tay đặt dưới vai, hai gối đặt dưới hông, giữ bụng hơi thu nhẹ để lưng không võng.',
      },
      {
        stepNumber: 2,
        title: 'Duỗi tay trái và chân phải',
        description:
          'Thở ra chậm, vươn tay trái về trước và duỗi chân phải ra sau song song mặt sàn.',
      },
      {
        stepNumber: 3,
        title: 'Giữ 2 giây rồi đổi bên',
        description:
          'Hít vào, thu tay chân về nhẹ nhàng rồi lặp lại với tay phải và chân trái.',
      },
    ],
    mochiTip:
      'Không cần nâng chân quá cao đâu — chỉ cần thẳng ngang thân người và giữ hông cân bằng là đẹp nhất!',
    inTodayWorkout: false,
    inLibrary: true,
  },
  {
    id: 'dead-bug',
    name: 'Đạp chân chậm trên thảm',
    group: 'core',
    groupLabel: 'Bụng & Lưng',
    level: 'Người mới',
    icon: 'accessibility_new',
    summaryLine: 'Bụng & Lưng • 2 hiệp × 10 nhịp',
    todayMeta: '2 hiệp × 10 nhịp • Nghỉ 35 giây',
    description:
      'Bài tập nằm ngửa cực kỳ êm lưng giúp làm khỏe vùng bụng dưới mà cổ và vai được nghỉ ngơi hoàn toàn.',
    sets: 2,
    repsLabel: '10 nhịp',
    restSeconds: 35,
    heroImage: SAKURA_IMAGES.mochiSquat,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Cơ bụng dưới', role: 'Tác động chính', isPrimary: true },
      { name: 'Cơ lõi ngang', role: 'Ổn định thắt lưng', isPrimary: true },
      { name: 'Cơ gấp hông', role: 'Phối hợp nhịp nhàng', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Nằm ngửa nâng gối 90 độ',
        description:
          'Áp nhẹ thắt lưng xuống thảm, đưa hai tay hướng trần và gập hai gối vuông góc trên không.',
      },
      {
        stepNumber: 2,
        title: 'Duỗi một chân xuống chậm rãi',
        description:
          'Thở ra, từ từ hạ thấp một chân gần chạm sàn (không chạm hẳn) trong khi tay đối diện hạ nhẹ qua đầu.',
      },
      {
        stepNumber: 3,
        title: 'Thu về và đổi bên',
        description:
          'Hít vào đưa tay chân về vị trí ban đầu, giữ lưng dưới luôn êm ái trên thảm.',
      },
    ],
    mochiTip:
      'Nếu cảm thấy lưng dưới bị nhấc lên khỏi thảm, bạn chỉ cần hạ chân ở góc cao hơn một chút là an toàn tuyệt đối!',
    inTodayWorkout: false,
    inLibrary: true,
  },
  // Stretch (4 library exercises)
  {
    id: 'hamstring-stretch',
    name: 'Giãn cơ đùi sau',
    group: 'stretch',
    groupLabel: 'Giãn cơ',
    level: 'Người mới',
    icon: 'spa',
    summaryLine: 'Giãn cơ • 2 hiệp × 30 giây',
    todayMeta: '2 hiệp × 30 giây • Thư giãn',
    description:
      'Thả lỏng toàn bộ mặt sau chân và thắt lưng sau buổi tập giúp cơ bắp phục hồi êm ái.',
    sets: 2,
    repsLabel: '30 giây',
    restSeconds: 20,
    heroImage: SAKURA_IMAGES.mochiCelebrate,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Cơ đùi sau', role: 'Giãn sâu dịu nhẹ', isPrimary: true },
      { name: 'Bắp chân', role: 'Thả lỏng căng cơ', isPrimary: true },
      { name: 'Thắt lưng', role: 'Hỗ trợ phục hồi', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Ngồi duỗi một chân trên thảm',
        description:
          'Ngồi thẳng lưng, duỗi thẳng chân phải về trước và gập nhẹ chân trái đặt vào đùi trong.',
      },
      {
        stepNumber: 2,
        title: 'Gập người nhẹ từ hông',
        description:
          'Hít sâu, thở ra và vươn người nhẹ về phía mũi chân đến khi cảm thấy căng dịu ở đùi sau.',
      },
      {
        stepNumber: 3,
        title: 'Giữ thở đều và đổi bên',
        description:
          'Giữ tư thế trong 30 giây với hơi thở êm, sau đó đổi sang chân còn lại.',
      },
    ],
    mochiTip:
      'Chỉ cần cảm giác căng dễ chịu, không cần cố chạm tay tới mũi chân đâu bạn nhé!',
    inTodayWorkout: true,
    inLibrary: true,
  },
  {
    id: 'child-pose',
    name: 'Tư thế Em bé thư giãn',
    group: 'stretch',
    groupLabel: 'Giãn cơ',
    level: 'Người mới',
    icon: 'self_improvement',
    summaryLine: 'Giãn cơ • 2 hiệp × 30 giây',
    todayMeta: '2 hiệp × 30 giây • Thả lỏng',
    description:
      'Tư thế nghỉ ngơi dịu dàng giúp kéo giãn nhẹ vùng lưng dưới, vai và làm dịu nhịp tim sau buổi tập.',
    sets: 2,
    repsLabel: '30 giây',
    restSeconds: 15,
    heroImage: SAKURA_IMAGES.mochiCelebrate,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Lưng dưới & Hông', role: 'Thả lỏng nhẹ nhàng', isPrimary: true },
      { name: 'Cơ vai & Lưng trên', role: 'Kéo giãn dịu êm', isPrimary: true },
      { name: 'Hơi thở', role: 'Làm dịu nhịp tim', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Quỳ nhẹ trên thảm',
        description:
          'Ngồi gập gối thoải mái, hai ngón chân cái chạm nhau và mở rộng nhẹ hai đầu gối.',
      },
      {
        stepNumber: 2,
        title: 'Vươn tay thả trán xuống thảm',
        description:
          'Thở ra, trượt hai bàn tay về phía trước và hạ nhẹ trán xuống thảm hoặc gối mềm.',
      },
      {
        stepNumber: 3,
        title: 'Hít thở sâu 5 nhịp chậm',
        description:
          'Cảm nhận phần lưng mở rộng theo từng nhịp hít vào và buông lỏng hoàn toàn khi thở ra.',
      },
    ],
    mochiTip:
      'Đây là tư thế Mochi hay nằm cuộn tròn nhất sau khi tập xong — bạn cứ nhắm mắt thư giãn thật sâu nhé!',
    inTodayWorkout: false,
    inLibrary: true,
  },
  {
    id: 'hip-opener',
    name: 'Mở khớp hông dịu nhẹ',
    group: 'stretch',
    groupLabel: 'Giãn cơ',
    level: 'Người mới',
    icon: 'spa',
    summaryLine: 'Giãn cơ • 2 hiệp × 30 giây',
    todayMeta: '2 hiệp × 30 giây • Linh hoạt',
    description:
      'Giúp giải tỏa cảm giác cứng hông do ngồi làm việc nhiều, mang lại sự nhẹ nhõm cho vùng chậu.',
    sets: 2,
    repsLabel: '30 giây',
    restSeconds: 15,
    heroImage: SAKURA_IMAGES.mochiCelebrate,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Cơ gập hông & Đùi trong', role: 'Mở rộng linh hoạt', isPrimary: true },
      { name: 'Vùng thắt lưng', role: 'Giảm căng cứng', isPrimary: false },
      { name: 'Cơ mông', role: 'Thư giãn nhẹ', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Ngồi áp hai lòng bàn chân vào nhau',
        description:
          'Ngồi thẳng trên thảm, gập hai gối mở sang hai bên như hình cánh bướm.',
      },
      {
        stepNumber: 2,
        title: 'Giữ lưng thẳng và thả lỏng gối',
        description:
          'Đặt tay nhẹ lên cổ chân, hít sâu và để hai đầu gối hạ xuống tự nhiên theo trọng lực.',
      },
      {
        stepNumber: 3,
        title: 'Nghiêng nhẹ người về trước',
        description:
          'Thở ra và gập người nhẹ từ hông khoảng vài centimet để cảm nhận độ giãn êm ái.',
      },
    ],
    mochiTip:
      'Tuyệt đối không dùng tay ấn mạnh đầu gối xuống nhé — cứ để cơ thể mở dần theo nhịp thở!',
    inTodayWorkout: false,
    inLibrary: true,
  },
  {
    id: 'shoulder-chest-stretch',
    name: 'Mở vai và lồng ngực',
    group: 'stretch',
    groupLabel: 'Giãn cơ',
    level: 'Người mới',
    icon: 'accessibility_new',
    summaryLine: 'Giãn cơ • 2 hiệp × 25 giây',
    todayMeta: '2 hiệp × 25 giây • Giảm mỏi vai gáy',
    description:
      'Cực kỳ phù hợp sau một ngày ngồi máy tính, giúp mở rộng ngực, cải thiện dáng đứng và giảm mỏi cổ vai.',
    sets: 2,
    repsLabel: '25 giây',
    restSeconds: 15,
    heroImage: SAKURA_IMAGES.mochiCoach,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Cơ ngực & Vai trước', role: 'Kéo giãn nhẹ', isPrimary: true },
      { name: 'Cổ vai gáy', role: 'Giảm căng cứng', isPrimary: true },
      { name: 'Lưng trên', role: 'Cải thiện tư thế', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Đứng hoặc ngồi thẳng lưng',
        description:
          'Đưa hai tay ra sau lưng và đan nhẹ các ngón tay lại (hoặc giữ hai đầu khăn nhỏ).',
      },
      {
        stepNumber: 2,
        title: 'Kéo nhẹ vai ra sau và mở ngực',
        description:
          'Hít vào sâu, hạ hai vai xuống xa khỏi tai và ưỡn nhẹ lồng ngực về phía trước.',
      },
      {
        stepNumber: 3,
        title: 'Giữ tư thế và thở chậm',
        description:
          'Giữ 25 giây với hơi thở đều, sau đó thả tay ra và lắc nhẹ cổ tay thư giãn.',
      },
    ],
    mochiTip:
      'Nếu tay chưa đan tới nhau được, bạn cầm một chiếc khăn mềm hoặc dây buộc là làm được ngay rất êm ái!',
    inTodayWorkout: false,
    inLibrary: true,
  },
];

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
    INSERT OR IGNORE INTO exercises (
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
