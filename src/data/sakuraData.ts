import type {
  AiMode,
  AppNotification,
  AuthUserSummary,
  ChatMessage,
  Exercise,
  ExerciseStep,
  GoalOption,
  MoodOption,
  MuscleGroupKey,
  SakuraUserState,
  TargetMuscle,
  WorkoutSession,
} from '../types/api';

export type {
  AiMode,
  AppNotification,
  AuthUserSummary,
  ChatMessage,
  Exercise,
  ExerciseStep,
  GoalOption,
  MoodOption,
  MuscleGroupKey,
  SakuraUserState,
  TargetMuscle,
  WorkoutSession,
};

export interface MuscleGroupMeta {
  key: Exclude<MuscleGroupKey, 'all'>;
  label: string;
  subtitle: string;
  icon: string;
  isTertiary?: boolean;
}

export const SAKURA_IMAGES = {
  mochiCoach: '/src/assets/images/mochi_coach_1796808168332.jpg',
  mochiSquat: '/src/assets/images/mochi_squat_1796808169455.jpg',
  muscleSquat: '/src/assets/images/muscle_squat_1796808170353.jpg',
  mochiCelebrate: '/src/assets/images/mochi_celebrate_1796808171633.jpg',
} as const;

export const GOAL_OPTIONS: GoalOption[] = [
  'Giữ dáng nhẹ nhàng',
  'Tăng sức bền',
  'Thư giãn cơ thể',
];

export const FREQUENCY_OPTIONS = [
  { value: 3, title: '3 buổi', subtitle: 'Thong thả' },
  { value: 4, title: '4 buổi', subtitle: 'Gợi ý' },
  { value: 5, title: '5 buổi', subtitle: 'Năng động' },
] as const;

export const SESSION_DURATION_OPTIONS = [10, 15, 20, 30] as const;

export const MOOD_OPTIONS: MoodOption[] = ['Nhẹ nhàng', 'Vừa sức', 'Hơi mệt'];

export const MUSCLE_GROUPS: MuscleGroupMeta[] = [
  {
    key: 'lower',
    label: 'Mông & Đùi',
    subtitle: '4 bài tập nhẹ',
    icon: 'directions_walk',
  },
  {
    key: 'upper',
    label: 'Tay & Vai',
    subtitle: '4 bài tạ nhỏ',
    icon: 'fitness_center',
  },
  {
    key: 'core',
    label: 'Bụng & Lưng',
    subtitle: '4 bài giữ tư thế',
    icon: 'accessibility_new',
  },
  {
    key: 'stretch',
    label: 'Giãn cơ',
    subtitle: '4 bài thư giãn',
    icon: 'spa',
    isTertiary: true,
  },
];

export function getTodayDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const TODAY_DATE_KEY = getTodayDateKey();
export const TODAY_WORKOUT_TITLE = 'Thân dưới nhẹ nhàng';

export const EXERCISES: Exercise[] = [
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
  // Lower (4)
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
    name: 'Chùng chân lùi nhẹ',
    group: 'lower',
    groupLabel: 'Mông & Đùi',
    level: 'Người mới',
    icon: 'directions_walk',
    summaryLine: 'Mông & Đùi • 3 hiệp × 10 mỗi bên',
    todayMeta: '3 hiệp × 10 mỗi bên • Nghỉ 45 giây',
    description:
      'Bước lùi một chân ra sau có kiểm soát giúp săn chắc đùi mông mà vẫn dịu nhẹ với khớp gối.',
    sets: 3,
    repsLabel: '10 mỗi bên',
    restSeconds: 45,
    heroImage: SAKURA_IMAGES.mochiSquat,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Cơ mông & Đùi trước', role: 'Tác động chính', isPrimary: true },
      { name: 'Cơ giữ thăng bằng', role: 'Ổn định hông', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Đứng thẳng hai chân mở bằng hông',
        description:
          'Giữ lưng thẳng tự nhiên, hai tay chống nhẹ ngang hông hoặc chắp trước ngực.',
      },
      {
        stepNumber: 2,
        title: 'Bước chân phải lùi về sau',
        description:
          'Hít vào, bước một chân ra sau và hạ nhẹ hai gối xuống góc thoải mái, gối trước thẳng hàng cổ chân.',
      },
      {
        stepNumber: 3,
        title: 'Thu chân về và đổi bên',
        description:
          'Thở ra, dồn lực vào chân trước để bước về tư thế đứng ban đầu rồi đổi chân.',
      },
    ],
    mochiTip:
      'Nếu hơi mất thăng bằng, bạn có thể đặt nhẹ một tay lên thành ghế hoặc tường cho vững nhé!',
    inTodayWorkout: false,
    inLibrary: true,
  },
  {
    id: 'calf-raise',
    name: 'Nhón gót săn chắc bắp chân',
    group: 'lower',
    groupLabel: 'Mông & Đùi',
    level: 'Người mới',
    icon: 'height',
    summaryLine: 'Mông & Đùi • 3 hiệp × 15 lần',
    todayMeta: '3 hiệp × 15 lần • Nghỉ 30 giây',
    description:
      'Động tác nhón gót đơn giản giúp bắp chân thon gọn, tăng tuần hoàn và hỗ trợ cổ chân vững vàng.',
    sets: 3,
    repsLabel: '15 lần',
    restSeconds: 30,
    heroImage: SAKURA_IMAGES.mochiSquat,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Cơ bắp chân', role: 'Tác động chính', isPrimary: true },
      { name: 'Cổ chân', role: 'Tăng độ ổn định', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Đứng thẳng vững vàng',
        description: 'Hai bàn chân mở bằng hông, mũi chân hướng thẳng về phía trước.',
      },
      {
        stepNumber: 2,
        title: 'Nhón cao gót chân',
        description:
          'Thở ra, từ từ nhấc gót chân lên cao hết mức thoải mái và giữ 1 giây ở đỉnh.',
      },
      {
        stepNumber: 3,
        title: 'Hạ gót chậm rãi',
        description: 'Hít vào và hạ gót chân xuống sàn nhẹ nhàng, không thả rơi tự do.',
      },
    ],
    mochiTip:
      'Chậm lại ở nhịp hạ xuống sẽ giúp bắp chân được kích hoạt êm mà hiệu quả hơn nhiều đó!',
    inTodayWorkout: false,
    inLibrary: true,
  },
  // Upper (4)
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
    name: 'Cuốn tay trước nhẹ nhàng',
    group: 'upper',
    groupLabel: 'Tay & Vai',
    level: 'Người mới',
    icon: 'fitness_center',
    summaryLine: 'Tay & Vai • 3 hiệp × 12 lần',
    todayMeta: '3 hiệp × 12 lần • Nghỉ 40 giây',
    description:
      'Động tác gập khuỷu tay với tạ nhẹ hoặc chai nước giúp cánh tay săn chắc và linh hoạt.',
    sets: 3,
    repsLabel: '12 lần',
    restSeconds: 40,
    heroImage: SAKURA_IMAGES.mochiCoach,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Cơ tay trước', role: 'Tác động chính', isPrimary: true },
      { name: 'Cẳng tay', role: 'Hỗ trợ cầm nắm', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Thả lỏng hai tay dọc thân',
        description: 'Đứng thẳng, cầm tạ nhẹ hướng lòng bàn tay về phía trước, ép sát khuỷu tay.',
      },
      {
        stepNumber: 2,
        title: 'Gập tay lên ngang vai',
        description: 'Thở ra, cuốn nhẹ cẳng tay lên phía vai mà không đung đưa lưng.',
      },
      {
        stepNumber: 3,
        title: 'Hạ tay có kiểm soát',
        description: 'Hít vào và duỗi tay xuống chậm rãi về tư thế ban đầu.',
      },
    ],
    mochiTip:
      'Giữ khuỷu tay cố định bên sườn giúp lực đi đúng vào cơ tay mà không mỏi lưng dưới nhé!',
    inTodayWorkout: false,
    inLibrary: true,
  },
  {
    id: 'tricep-kickback-light',
    name: 'Duỗi tay sau thon gọn',
    group: 'upper',
    groupLabel: 'Tay & Vai',
    level: 'Người mới',
    icon: 'sports_gymnastics',
    summaryLine: 'Tay & Vai • 3 hiệp × 12 lần',
    todayMeta: '3 hiệp × 12 lần • Nghỉ 40 giây',
    description:
      'Tác động dịu nhẹ vào vùng mặt sau cánh tay, giúp phần bắp tay sau gọn gàng hơn mỗi ngày.',
    sets: 3,
    repsLabel: '12 lần',
    restSeconds: 40,
    heroImage: SAKURA_IMAGES.mochiCoach,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Cơ tay sau', role: 'Tác động chính', isPrimary: true },
      { name: 'Lưng trên', role: 'Giữ tư thế thẳng', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Hơi gập người nhẹ từ hông',
        description:
          'Gối hơi chùng, lưng thẳng, nâng khuỷu tay lên ngang thân người tạo góc 90 độ.',
      },
      {
        stepNumber: 2,
        title: 'Duỗi cẳng tay ra sau',
        description: 'Thở ra, duỗi thẳng cẳng tay về phía sau và siết nhẹ bắp tay sau 1 giây.',
      },
      {
        stepNumber: 3,
        title: 'Thu tay về góc vuông',
        description: 'Hít vào, gập khuỷu tay trở lại chậm rãi rồi lặp lại.',
      },
    ],
    mochiTip:
      'Không cần dùng tạ nặng đâu, chỉ cần giữ nhịp chậm và duỗi hết biên độ là đã rất hiệu quả rồi!',
    inTodayWorkout: false,
    inLibrary: true,
  },
  // Core (4)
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
    name: 'Chạm tay chân đối xứng (Bird-Dog)',
    group: 'core',
    groupLabel: 'Bụng & Lưng',
    level: 'Người mới',
    icon: 'accessibility_new',
    summaryLine: 'Bụng & Lưng • 2 hiệp × 8 mỗi bên',
    todayMeta: '2 hiệp × 8 mỗi bên • Nghỉ 35 giây',
    description:
      'Tăng cường cơ bụng sâu, cơ lưng dưới và cải thiện thăng bằng cột sống nhẹ nhàng trên thảm.',
    sets: 2,
    repsLabel: '8 mỗi bên',
    restSeconds: 35,
    heroImage: SAKURA_IMAGES.mochiCoach,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Cơ lõi sâu & Lưng dưới', role: 'Tác động chính', isPrimary: true },
      { name: 'Vai & Mông', role: 'Giữ cân bằng', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Chuẩn bị tư thế cái bàn',
        description: 'Chống hai tay dưới vai và hai gối dưới hông, giữ cổ thẳng hàng cột sống.',
      },
      {
        stepNumber: 2,
        title: 'Duỗi tay trái và chân phải',
        description:
          'Thở ra, vươn thẳng tay trái về trước đồng thời duỗi chân phải ra sau song song mặt sàn.',
      },
      {
        stepNumber: 3,
        title: 'Thu về êm ái và đổi bên',
        description: 'Hít vào, thu tay chân về nhẹ nhàng không xoay lệch hông rồi đổi bên.',
      },
    ],
    mochiTip:
      'Đừng nâng chân quá cao làm võng lưng — chỉ cần vươn dài thẳng ngang hông là đẹp nhất!',
    inTodayWorkout: false,
    inLibrary: true,
  },
  {
    id: 'dead-bug',
    name: 'Giữ bụng thăng bằng (Dead-Bug)',
    group: 'core',
    groupLabel: 'Bụng & Lưng',
    level: 'Người mới',
    icon: 'self_improvement',
    summaryLine: 'Bụng & Lưng • 2 hiệp × 8 mỗi bên',
    todayMeta: '2 hiệp × 8 mỗi bên • Nghỉ 35 giây',
    description:
      'Bài tập nằm ngửa bảo vệ lưng dưới tuyệt đối, kích hoạt cơ bụng sâu an toàn cho người mới.',
    sets: 2,
    repsLabel: '8 mỗi bên',
    restSeconds: 35,
    heroImage: SAKURA_IMAGES.mochiSquat,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Cơ bụng sâu', role: 'Tác động chính', isPrimary: true },
      { name: 'Lưng dưới', role: 'Áp sát thảm an toàn', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Nằm ngửa nâng tay và gối',
        description:
          'Áp nhẹ thắt lưng xuống thảm, đưa hai tay thẳng lên trần và gập gối góc 90 độ.',
      },
      {
        stepNumber: 2,
        title: 'Hạ tay và chân đối bên',
        description:
          'Thở ra, hạ chậm tay phải qua đầu và duỗi chân trái gần sát sàn mà lưng vẫn áp thảm.',
      },
      {
        stepNumber: 3,
        title: 'Đưa về giữa rồi đổi bên',
        description: 'Hít vào thu về vị trí ban đầu và lặp lại với bên còn lại.',
      },
    ],
    mochiTip:
      'Nếu lưng dưới hơi nhấc khỏi thảm, bạn chỉ cần hạ chân cao hơn một chút là an toàn ngay!',
    inTodayWorkout: false,
    inLibrary: true,
  },
  // Stretch (4)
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
    icon: 'spa',
    summaryLine: 'Giãn cơ • 2 hiệp × 30 giây',
    todayMeta: '2 hiệp × 30 giây • Thả lỏng lưng',
    description:
      'Tư thế nghỉ ngơi kinh điển giúp thả lỏng lưng dưới, vai gáy và làm dịu nhịp tim sau tập.',
    sets: 2,
    repsLabel: '30 giây',
    restSeconds: 15,
    heroImage: SAKURA_IMAGES.mochiCelebrate,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Lưng dưới & Hông', role: 'Thư giãn sâu', isPrimary: true },
      { name: 'Vai & Cổ', role: 'Giải tỏa căng thẳng', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Quỳ gối mở nhẹ sang hai bên',
        description: 'Ngồi trên gót chân, hai ngón chân cái chạm nhau tự nhiên.',
      },
      {
        stepNumber: 2,
        title: 'Vươn dài hai tay về trước',
        description: 'Thở ra, hạ trán chạm nhẹ xuống thảm và duỗi dài cánh tay về phía trước.',
      },
      {
        stepNumber: 3,
        title: 'Hít thở sâu thả lỏng toàn thân',
        description: 'Giữ 30 giây, cảm nhận lưng dưới và vai mềm ra theo từng nhịp thở.',
      },
    ],
    mochiTip:
      'Bạn có thể đặt thêm chiếc gối mỏng dưới trán hoặc giữa bắp chân nếu thấy căng gối nhé!',
    inTodayWorkout: false,
    inLibrary: true,
  },
  {
    id: 'hip-opener',
    name: 'Mở khớp hông cánh bướm',
    group: 'stretch',
    groupLabel: 'Giãn cơ',
    level: 'Người mới',
    icon: 'filter_vintage',
    summaryLine: 'Giãn cơ • 2 hiệp × 30 giây',
    todayMeta: '2 hiệp × 30 giây • Giải mỏi hông',
    description:
      'Giúp khớp hông và đùi trong bớt căng cứng, đặc biệt dễ chịu cho người ngồi làm việc nhiều.',
    sets: 2,
    repsLabel: '30 giây',
    restSeconds: 15,
    heroImage: SAKURA_IMAGES.mochiCelebrate,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Khớp hông & Đùi trong', role: 'Giãn dịu nhẹ', isPrimary: true },
      { name: 'Lưng dưới', role: 'Giảm áp lực ngồi lâu', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Ngồi áp hai lòng bàn chân vào nhau',
        description: 'Ngồi thẳng lưng trên thảm, gập hai gối mở sang hai bên như cánh bướm.',
      },
      {
        stepNumber: 2,
        title: 'Giữ cổ chân và thả lỏng vai',
        description: 'Hai tay đặt nhẹ lên cổ chân, hạ thấp vai và giữ cột sống vươn dài.',
      },
      {
        stepNumber: 3,
        title: 'Thở đều và vươn nhẹ người',
        description: 'Có thể hơi nghiêng nhẹ người về trước nếu thoải mái và giữ 30 giây.',
      },
    ],
    mochiTip:
      'Không cần ấn đầu gối chạm sàn đâu — để trọng lực tự nhiên thả lỏng khớp hông là đủ rồi!',
    inTodayWorkout: false,
    inLibrary: true,
  },
  {
    id: 'shoulder-chest-stretch',
    name: 'Mở vai & giãn ngực nhẹ',
    group: 'stretch',
    groupLabel: 'Giãn cơ',
    level: 'Người mới',
    icon: 'self_improvement',
    summaryLine: 'Giãn cơ • 2 hiệp × 30 giây',
    todayMeta: '2 hiệp × 30 giây • Thư giãn vai gáy',
    description:
      'Kéo giãn vùng ngực trước và vai giúp cải thiện dáng đứng và giảm mỏi cổ vai gáy.',
    sets: 2,
    repsLabel: '30 giây',
    restSeconds: 15,
    heroImage: SAKURA_IMAGES.mochiCoach,
    muscleImage: SAKURA_IMAGES.muscleSquat,
    targetMuscles: [
      { name: 'Cơ ngực & Vai trước', role: 'Mở rộng dịu nhẹ', isPrimary: true },
      { name: 'Cổ & Gáy', role: 'Giảm gù mỏi', isPrimary: false },
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Đan nhẹ hai tay sau lưng',
        description: 'Đứng hoặc ngồi thẳng lưng, đưa hai tay ra sau và nắm nhẹ lấy nhau.',
      },
      {
        stepNumber: 2,
        title: 'Mở rộng lồng ngực',
        description: 'Hít vào, kéo nhẹ vai ra sau và xuống dưới để mở căng vùng ngực trước.',
      },
      {
        stepNumber: 3,
        title: 'Giữ và thở chậm',
        description: 'Giữ tư thế trong 30 giây, thở ra nhẹ nhàng và thả lỏng cánh tay.',
      },
    ],
    mochiTip:
      'Mỗi khi ngồi máy tính lâu, làm động tác này 30 giây sẽ thấy vai nhẹ hẳn đi luôn đó!',
    inTodayWorkout: false,
    inLibrary: true,
  },
];

const PLAN_CONFIG: Record<
  GoalOption,
  { title: string; subtitle: string; exerciseIds: string[] }
> = {
  'Giữ dáng nhẹ nhàng': {
    title: 'Thân dưới nhẹ nhàng',
    subtitle: 'Vận động dịu êm giúp săn chắc mông đùi và giữ dáng cân đối mỗi ngày',
    exerciseIds: ['warmup-joints', 'bodyweight-squat', 'glute-bridge', 'hamstring-stretch'],
  },
  'Tăng sức bền': {
    title: 'Toàn thân tăng sức bền',
    subtitle: 'Chuỗi bài phối hợp thân trên, thân dưới và cơ lõi để cơ thể dẻo dai hơn',
    exerciseIds: [
      'warmup-joints',
      'bodyweight-squat',
      'wall-pushup',
      'bird-dog',
      'hamstring-stretch',
    ],
  },
  'Thư giãn cơ thể': {
    title: 'Giãn cơ & Thả lỏng',
    subtitle: 'Nhịp tập chậm rãi giải tỏa căng mỏi vai gáy, cột sống và khớp hông',
    exerciseIds: ['warmup-joints', 'cat-cow', 'child-pose', 'hip-opener', 'hamstring-stretch'],
  },
};

export function getTodayWorkoutPlan(
  goal: GoalOption,
  exercises: Exercise[]
): { title: string; subtitle: string; exercises: Exercise[] } {
  const config = PLAN_CONFIG[goal] ?? PLAN_CONFIG['Giữ dáng nhẹ nhàng'];
  const byId = new Map(exercises.map((ex) => [ex.id, ex]));

  const planned: Exercise[] = [];
  for (const id of config.exerciseIds) {
    const match = byId.get(id);
    if (match) {
      planned.push(match);
    }
  }

  if (planned.length >= 2) {
    return {
      title: config.title,
      subtitle: config.subtitle,
      exercises: planned,
    };
  }

  const flagged = exercises.filter((ex) => ex.inTodayWorkout);
  const fallback = flagged.length > 0 ? flagged : exercises.slice(0, 4);
  return {
    title: config.title,
    subtitle: config.subtitle,
    exercises: fallback,
  };
}

export const DEFAULT_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-warmup',
    title: 'Chào mừng đến với SakuraGym!',
    timeLabel: 'Hôm nay',
    body: 'Mèo Mochi đã chuẩn bị sẵn lộ trình nhẹ nhàng cho bạn. Hãy bắt đầu buổi tập đầu tiên bất cứ khi nào bạn sẵn sàng nhé!',
    icon: 'alarm',
    accent: 'blush',
    isRead: false,
    createdAt: new Date().toISOString(),
  },
];

export const QUICK_AI_PROMPTS = [
  {
    label: 'Sửa tư thế Squat',
    prompt: 'Sửa tư thế Squat cho người mới',
  },
  {
    label: 'Bài tập 10 phút',
    prompt: 'Gợi ý bài tập 10 phút nhẹ nhàng',
  },
  {
    label: 'Ăn gì trước tập?',
    prompt: 'Nên ăn gì nhẹ trước khi tập?',
  },
] as const;

export const INITIAL_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: 'mochi-welcome',
    role: 'mochi',
    text: 'Chào bạn! Mình là mèo Mochi. Hôm nay bạn cần mình hướng dẫn sửa tư thế hay gợi ý bài tập nhẹ nhàng nào không?',
    createdAt: new Date().toISOString(),
  },
];
