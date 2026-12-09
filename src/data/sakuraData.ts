export type MuscleGroupKey = 'all' | 'lower' | 'upper' | 'core' | 'stretch';
export type GoalOption = 'Giữ dáng nhẹ nhàng' | 'Tăng sức bền' | 'Thư giãn cơ thể';
export type MoodOption = 'Nhẹ nhàng' | 'Vừa sức' | 'Hơi mệt';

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
}

export interface MuscleGroupMeta {
  key: Exclude<MuscleGroupKey, 'all'>;
  label: string;
  subtitle: string;
  icon: string;
  isTertiary?: boolean;
}

export interface AppNotification {
  id: string;
  title: string;
  timeLabel: string;
  body: string;
  icon: string;
  accent: 'blush' | 'tertiary' | 'mist';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'mochi';
  text: string;
  isError?: boolean;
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
    subtitle: '8 bài tập nhẹ',
    icon: 'directions_walk',
  },
  {
    key: 'upper',
    label: 'Tay & Vai',
    subtitle: '6 bài tạ nhỏ',
    icon: 'fitness_center',
  },
  {
    key: 'core',
    label: 'Bụng & Lưng',
    subtitle: '6 bài giữ tư thế',
    icon: 'accessibility_new',
  },
  {
    key: 'stretch',
    label: 'Giãn cơ',
    subtitle: '5 bài thư giãn',
    icon: 'spa',
    isTertiary: true,
  },
];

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
];

export const DEFAULT_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-warmup',
    title: 'Đến giờ khởi động rồi!',
    timeLabel: '07:30',
    body: 'Mèo Mochi đã chuẩn bị sẵn bài Thân dưới nhẹ nhàng 15 phút cho bạn hôm nay.',
    icon: 'alarm',
    accent: 'blush',
  },
  {
    id: 'notif-streak',
    title: 'Chuỗi 4 ngày liên tiếp',
    timeLabel: 'Hôm qua',
    body: 'Bạn đang giữ nhịp tập rất đều. Chỉ còn 3 ngày nữa để mở khóa huy hiệu Cánh hoa bền bỉ!',
    icon: 'local_fire_department',
    accent: 'tertiary',
  },
  {
    id: 'notif-stretch',
    title: 'Gợi ý giãn cơ buổi tối',
    timeLabel: '2 ngày trước',
    body: 'Dành 5 phút giãn cơ đùi sau và hông trước khi ngủ giúp cơ bắp phục hồi êm ái hơn.',
    icon: 'spa',
    accent: 'mist',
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
    text: 'Chào Linh! Mình là mèo Mochi. Hôm nay bạn cần mình hướng dẫn sửa tư thế hay gợi ý bài tập nhẹ nhàng nào không?',
  },
  {
    id: 'sample-user-1',
    role: 'user',
    text: 'Squat không tạ bị mỏi đầu gối thì sửa sao ạ?',
  },
  {
    id: 'sample-mochi-1',
    role: 'mochi',
    text: 'Bạn thử đẩy hông ra sau nhiều hơn một chút, giữ đầu gối mở theo hướng mũi chân và không cần hạ quá sâu nhé. Nếu vẫn mỏi, mình đổi sang bài Nâng hông cơ bản nha!',
  },
];

export const TODAY_DATE_KEY = '2026-12-08';
export const TODAY_WORKOUT_TITLE = 'Thân dưới nhẹ nhàng';
