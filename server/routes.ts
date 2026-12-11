import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import express, { type NextFunction, type Request, type Response, type Router } from 'express';
import {
  HttpError,
  loginWithCredentials,
  logoutSession,
  provisionGuestUser,
  registerOrUpgradeUser,
  requireAuthenticatedUser,
  resolveAuthenticatedUser,
  setSessionCookie,
} from './auth.ts';
import {
  buildUserState,
  DATE_KEY_REGEX,
  getExerciseForUser,
  getUnreadNotificationIds,
  getUserById,
  GROUP_META,
  insertChatMessage,
  insertNotification,
  listChatMessagesForUser,
  listExercisesForUser,
  listNotificationsForUser,
  listSessionsForUser,
  mapAuthUser,
  mapExerciseRow,
  normalizeDateKey,
  TIME_REGEX,
  VALID_GOALS,
  VALID_GROUPS,
  VALID_MOODS,
  VALID_THEMES,
  type GoalOption,
  type MoodOption,
  type MuscleGroup,
  type ThemeMode,
} from './db.ts';
import { generateMochiReply, getAiMode, isGeminiConfigured } from './mochiService.ts';

type RouteHandler = (req: Request, res: Response, next: NextFunction) => Promise<void> | void;

function wrap(fn: RouteHandler): RouteHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function buildAuthPayload(db: DatabaseSync, userId: string, token: string, todayDateKey: string) {
  const user = getUserById(db, userId);
  if (!user) {
    throw new HttpError(404, 'Không tìm thấy tài khoản.');
  }
  return {
    sessionToken: token,
    authUser: mapAuthUser(user),
    userState: buildUserState(db, user, todayDateKey),
    exercises: listExercisesForUser(db, user.id),
    sessions: listSessionsForUser(db, user.id),
    notifications: listNotificationsForUser(db, user.id),
    chatMessages: listChatMessagesForUser(db, user.id),
  };
}

function hasNotificationTitle(db: DatabaseSync, userId: string, title: string): boolean {
  const row = db
    .prepare('SELECT id FROM notifications WHERE user_id = ? AND title = ? LIMIT 1')
    .get(userId, title) as { id: string } | undefined;
  return Boolean(row);
}

export function createApiRouter(db: DatabaseSync): Router {
  const router = express.Router();

  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      db: 'sqlite',
      aiConfigured: isGeminiConfigured(),
      aiMode: getAiMode(),
    });
  });

  router.get(
    '/bootstrap',
    wrap((req, res) => {
      const todayDateKey = normalizeDateKey(req.query.dateKey);
      const resolved = resolveAuthenticatedUser(db, req);
      const { user, token } = resolved ?? provisionGuestUser(db);
      setSessionCookie(req, res, token);

      res.json({
        ...buildAuthPayload(db, user.id, token, todayDateKey),
        aiMode: getAiMode(),
        aiConfigured: isGeminiConfigured(),
        todayDateKey,
      });
    })
  );

  router.post(
    '/auth/register',
    wrap((req, res) => {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const todayDateKey = normalizeDateKey(req.query.dateKey ?? body.dateKey);
      const resolved = resolveAuthenticatedUser(db, req);
      const { user, token } = registerOrUpgradeUser(db, {
        currentUser: resolved?.user ?? null,
        email: body.email,
        password: body.password,
        displayName: body.displayName,
      });
      setSessionCookie(req, res, token);
      res.status(201).json(buildAuthPayload(db, user.id, token, todayDateKey));
    })
  );

  router.post(
    '/auth/login',
    wrap((req, res) => {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const todayDateKey = normalizeDateKey(req.query.dateKey ?? body.dateKey);
      const { user, token } = loginWithCredentials(db, {
        email: body.email,
        password: body.password,
      });
      setSessionCookie(req, res, token);
      res.json(buildAuthPayload(db, user.id, token, todayDateKey));
    })
  );

  router.post(
    '/auth/logout',
    wrap((req, res) => {
      logoutSession(db, req, res);
      res.json({ ok: true });
    })
  );

  router.patch(
    '/profile',
    wrap((req, res) => {
      const { user } = requireAuthenticatedUser(db, req);
      const body = (req.body ?? {}) as Record<string, unknown>;
      const todayDateKey = normalizeDateKey(req.query.dateKey ?? body.dateKey);

      const updates: string[] = [];
      const values: Array<string | number> = [];

      let nextDisplayName = user.display_name;
      let nextGoal = user.goal;
      let nextWeeklyFrequency = user.weekly_frequency;
      let nextOnboardingCompleted = Boolean(user.onboarding_completed);

      if (body.displayName !== undefined) {
        if (typeof body.displayName !== 'string') {
          throw new HttpError(400, 'Tên hiển thị không hợp lệ.');
        }
        const trimmed = body.displayName.trim();
        if (trimmed.length < 1 || trimmed.length > 80) {
          throw new HttpError(400, 'Tên hiển thị cần từ 1 đến 80 ký tự.');
        }
        nextDisplayName = trimmed;
        updates.push('display_name = ?');
        values.push(trimmed);
      }

      if (body.goal !== undefined) {
        if (typeof body.goal !== 'string' || !VALID_GOALS.has(body.goal as GoalOption)) {
          throw new HttpError(400, 'Mục tiêu tập luyện không hợp lệ.');
        }
        nextGoal = body.goal as GoalOption;
        updates.push('goal = ?');
        values.push(nextGoal);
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
        nextWeeklyFrequency = body.weeklyFrequency;
        updates.push('weekly_frequency = ?');
        values.push(body.weeklyFrequency);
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
        updates.push('session_minutes = ?');
        values.push(body.sessionMinutes);
      }

      if (body.reminderEnabled !== undefined) {
        if (typeof body.reminderEnabled !== 'boolean') {
          throw new HttpError(400, 'Cài đặt nhắc nhở không hợp lệ.');
        }
        updates.push('reminder_enabled = ?');
        values.push(body.reminderEnabled ? 1 : 0);
      }

      if (body.reminderTime !== undefined) {
        if (typeof body.reminderTime !== 'string' || !TIME_REGEX.test(body.reminderTime)) {
          throw new HttpError(400, 'Giờ nhắc nhở phải theo định dạng HH:MM.');
        }
        updates.push('reminder_time = ?');
        values.push(body.reminderTime);
      }

      if (body.mochiTipsEnabled !== undefined) {
        if (typeof body.mochiTipsEnabled !== 'boolean') {
          throw new HttpError(400, 'Cài đặt gợi ý Mochi không hợp lệ.');
        }
        updates.push('mochi_tips_enabled = ?');
        values.push(body.mochiTipsEnabled ? 1 : 0);
      }

      if (body.themeMode !== undefined) {
        if (
          typeof body.themeMode !== 'string' ||
          !VALID_THEMES.has(body.themeMode as ThemeMode)
        ) {
          throw new HttpError(400, 'Giao diện phải là light hoặc dark.');
        }
        updates.push('theme_mode = ?');
        values.push(body.themeMode);
      }

      let becameOnboarded = false;
      if (body.onboardingCompleted !== undefined) {
        if (typeof body.onboardingCompleted !== 'boolean') {
          throw new HttpError(400, 'Trạng thái hoàn thành onboarding không hợp lệ.');
        }
        becameOnboarded = !user.onboarding_completed && body.onboardingCompleted;
        nextOnboardingCompleted = body.onboardingCompleted;
        updates.push('onboarding_completed = ?');
        values.push(nextOnboardingCompleted ? 1 : 0);
      }

      const now = new Date().toISOString();
      db.exec('BEGIN');
      try {
        if (updates.length > 0) {
          updates.push('updated_at = ?');
          values.push(now, user.id);
          db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...values);
        }

        if (becameOnboarded) {
          insertNotification(db, {
            id: `notif_onboard_${crypto.randomUUID()}`,
            userId: user.id,
            title: 'Lộ trình SakuraGym đã sẵn sàng!',
            body: `Chào ${nextDisplayName}! Mèo Mochi đã lưu mục tiêu "${nextGoal}" với lịch ${nextWeeklyFrequency} buổi/tuần cho bạn.`,
            icon: 'spa',
            accent: 'blush',
            isRead: false,
            createdAt: now,
          });
        }
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }

      const updatedUser = getUserById(db, user.id)!;
      res.json({
        authUser: mapAuthUser(updatedUser),
        userState: buildUserState(db, updatedUser, todayDateKey),
        notifications: listNotificationsForUser(db, user.id),
      });
    })
  );

  router.post(
    '/profile/reset',
    wrap((req, res) => {
      const { user } = requireAuthenticatedUser(db, req);
      const todayDateKey = normalizeDateKey(req.query.dateKey);
      const now = new Date().toISOString();

      db.exec('BEGIN');
      try {
        db.prepare(
          `UPDATE users
           SET onboarding_completed = 0, last_workout_mood = 'Vừa sức', updated_at = ?
           WHERE id = ?`
        ).run(now, user.id);
        db.prepare('DELETE FROM workout_sessions WHERE user_id = ?').run(user.id);
        db.prepare('DELETE FROM daily_exercise_completions WHERE user_id = ?').run(user.id);
        db.prepare('DELETE FROM notifications WHERE user_id = ?').run(user.id);

        insertNotification(db, {
          id: `notif_reset_${crypto.randomUUID()}`,
          userId: user.id,
          title: 'Đã làm mới hành trình tập luyện',
          body: 'Mọi thống kê đã được đưa về vạch xuất phát. Mèo Mochi sẵn sàng bắt đầu lại thật nhẹ nhàng cùng bạn!',
          icon: 'refresh',
          accent: 'mist',
          isRead: false,
          createdAt: now,
        });
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }

      const updatedUser = getUserById(db, user.id)!;
      res.json({
        userState: buildUserState(db, updatedUser, todayDateKey),
        sessions: [],
        notifications: listNotificationsForUser(db, user.id),
      });
    })
  );

  router.get(
    '/exercises',
    wrap((req, res) => {
      const resolved = resolveAuthenticatedUser(db, req);
      const exercises = listExercisesForUser(db, resolved?.user.id ?? null);
      res.json({ exercises });
    })
  );

  router.post(
    '/exercises',
    wrap((req, res) => {
      const { user } = requireAuthenticatedUser(db, req);
      const body = (req.body ?? {}) as Record<string, unknown>;

      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (name.length < 1 || name.length > 80) {
        throw new HttpError(400, 'Tên bài tập cần từ 1 đến 80 ký tự.');
      }

      if (typeof body.group !== 'string' || !VALID_GROUPS.has(body.group as MuscleGroup)) {
        throw new HttpError(400, 'Nhóm cơ không hợp lệ.');
      }
      const group = body.group as MuscleGroup;

      if (
        typeof body.sets !== 'number' ||
        !Number.isInteger(body.sets) ||
        body.sets < 1 ||
        body.sets > 10
      ) {
        throw new HttpError(400, 'Số hiệp phải từ 1 đến 10.');
      }

      const repsLabel = typeof body.repsLabel === 'string' ? body.repsLabel.trim() : '';
      if (repsLabel.length < 1 || repsLabel.length > 30) {
        throw new HttpError(400, 'Số lần / thời lượng mỗi hiệp cần từ 1 đến 30 ký tự.');
      }

      if (
        typeof body.restSeconds !== 'number' ||
        !Number.isInteger(body.restSeconds) ||
        body.restSeconds < 0 ||
        body.restSeconds > 300
      ) {
        throw new HttpError(400, 'Thời gian nghỉ phải từ 0 đến 300 giây.');
      }

      const description = typeof body.description === 'string' ? body.description.trim() : '';
      if (description.length < 1 || description.length > 500) {
        throw new HttpError(400, 'Mô tả bài tập cần từ 1 đến 500 ký tự.');
      }

      let mochiTip =
        'Hãy lắng nghe cơ thể, giữ nhịp thở đều và tập chậm rãi theo sức của mình nhé!';
      if (body.mochiTip !== undefined) {
        if (typeof body.mochiTip !== 'string') {
          throw new HttpError(400, 'Lời khuyên Mochi không hợp lệ.');
        }
        const trimmedTip = body.mochiTip.trim();
        if (trimmedTip.length > 300) {
          throw new HttpError(400, 'Lời khuyên Mochi tối đa 300 ký tự.');
        }
        if (trimmedTip.length > 0) {
          mochiTip = trimmedTip;
        }
      }

      const meta = GROUP_META[group];
      const id = `custom_${crypto.randomUUID()}`;
      const summaryLine = `${meta.label} • ${body.sets} hiệp × ${repsLabel}`;
      const todayMeta = `${body.sets} hiệp × ${repsLabel} • Nghỉ ${body.restSeconds} giây`;
      const targetMuscles = [
        { name: meta.label, role: 'Tác động chính', isPrimary: true },
        { name: 'Cơ lõi hỗ trợ', role: 'Giữ thăng bằng', isPrimary: false },
      ];
      const steps = [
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
      const createdAt = new Date().toISOString();

      db.prepare(
        `INSERT INTO exercises (
          id, owner_id, name, muscle_group, group_label, level, icon,
          summary_line, today_meta, description, sets, reps_label, rest_seconds,
          hero_image, muscle_image, target_muscles_json, steps_json, mochi_tip,
          in_today_workout, in_library, created_at
        ) VALUES (
          ?, ?, ?, ?, ?, 'Tự tạo', ?,
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?,
          0, 1, ?
        )`
      ).run(
        id,
        user.id,
        name,
        group,
        meta.label,
        meta.icon,
        summaryLine,
        todayMeta,
        description,
        body.sets,
        repsLabel,
        body.restSeconds,
        meta.heroImage,
        meta.muscleImage,
        JSON.stringify(targetMuscles),
        JSON.stringify(steps),
        mochiTip,
        createdAt
      );

      const createdRow = getExerciseForUser(db, id, user.id)!;
      res.status(201).json({ exercise: mapExerciseRow(createdRow) });
    })
  );

  router.delete(
    '/exercises/:id',
    wrap((req, res) => {
      const { user } = requireAuthenticatedUser(db, req);
      const exerciseId = req.params.id;
      const existing = db
        .prepare('SELECT id, owner_id FROM exercises WHERE id = ?')
        .get(exerciseId) as { id: string; owner_id: string | null } | undefined;

      if (!existing) {
        throw new HttpError(404, 'Không tìm thấy bài tập.');
      }
      if (!existing.owner_id || existing.owner_id !== user.id) {
        throw new HttpError(403, 'Bạn chỉ có thể xoá bài tập do chính mình tạo.');
      }

      db.prepare('DELETE FROM exercises WHERE id = ? AND owner_id = ?').run(exerciseId, user.id);
      res.json({ ok: true });
    })
  );

  router.post(
    '/favorites/:exerciseId/toggle',
    wrap((req, res) => {
      const { user } = requireAuthenticatedUser(db, req);
      const { exerciseId } = req.params;
      const exercise = getExerciseForUser(db, exerciseId, user.id);
      if (!exercise) {
        throw new HttpError(404, 'Không tìm thấy bài tập.');
      }

      const existing = db
        .prepare('SELECT 1 FROM user_favorites WHERE user_id = ? AND exercise_id = ?')
        .get(user.id, exerciseId);

      if (existing) {
        db.prepare('DELETE FROM user_favorites WHERE user_id = ? AND exercise_id = ?').run(
          user.id,
          exerciseId
        );
      } else {
        db.prepare(
          'INSERT INTO user_favorites (user_id, exercise_id, created_at) VALUES (?, ?, ?)'
        ).run(user.id, exerciseId, new Date().toISOString());
      }

      const updated = buildUserState(db, user);
      res.json({ favoriteExerciseIds: updated.favoriteExerciseIds });
    })
  );

  router.post(
    '/today-exercises/:exerciseId/toggle',
    wrap((req, res) => {
      const { user } = requireAuthenticatedUser(db, req);
      const { exerciseId } = req.params;
      const body = (req.body ?? {}) as Record<string, unknown>;
      const dateKey = normalizeDateKey(body.dateKey ?? req.query.dateKey);

      const exercise = getExerciseForUser(db, exerciseId, user.id);
      if (!exercise) {
        throw new HttpError(404, 'Không tìm thấy bài tập.');
      }

      const existing = db
        .prepare(
          'SELECT 1 FROM daily_exercise_completions WHERE user_id = ? AND date_key = ? AND exercise_id = ?'
        )
        .get(user.id, dateKey, exerciseId);

      if (existing) {
        db.prepare(
          'DELETE FROM daily_exercise_completions WHERE user_id = ? AND date_key = ? AND exercise_id = ?'
        ).run(user.id, dateKey, exerciseId);
      } else {
        db.prepare(
          `INSERT INTO daily_exercise_completions (user_id, date_key, exercise_id, completed_at)
           VALUES (?, ?, ?, ?)`
        ).run(user.id, dateKey, exerciseId, new Date().toISOString());
      }

      const updated = buildUserState(db, user, dateKey);
      res.json({ completedTodayIds: updated.completedTodayIds });
    })
  );

  router.get(
    '/sessions',
    wrap((req, res) => {
      const { user } = requireAuthenticatedUser(db, req);
      let month: string | undefined;
      if (req.query.month !== undefined) {
        if (typeof req.query.month !== 'string' || !/^\d{4}-\d{2}$/.test(req.query.month)) {
          throw new HttpError(400, 'Tham số month phải có định dạng YYYY-MM.');
        }
        month = req.query.month;
      }
      res.json({ sessions: listSessionsForUser(db, user.id, month) });
    })
  );

  router.post(
    '/sessions',
    wrap((req, res) => {
      const { user } = requireAuthenticatedUser(db, req);
      const body = (req.body ?? {}) as Record<string, unknown>;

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

      if (body.dateKey !== undefined && (typeof body.dateKey !== 'string' || !DATE_KEY_REGEX.test(body.dateKey))) {
        throw new HttpError(400, 'dateKey phải có định dạng YYYY-MM-DD.');
      }
      const dateKey = normalizeDateKey(body.dateKey);

      const sessionId = `sess_${crypto.randomUUID()}`;
      const now = new Date().toISOString();

      db.exec('BEGIN');
      try {
        db.prepare(
          `INSERT INTO workout_sessions (
            id, user_id, workout_title, duration_minutes, completed_exercises,
            total_exercises, exercise_ids_json, mood, date_key, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          sessionId,
          user.id,
          workoutTitle,
          body.durationMinutes,
          body.completedExercises,
          body.totalExercises,
          JSON.stringify(exerciseIds),
          mood,
          dateKey,
          now
        );

        const markStmt = db.prepare(
          `INSERT OR IGNORE INTO daily_exercise_completions (user_id, date_key, exercise_id, completed_at)
           VALUES (?, ?, ?, ?)`
        );
        for (const exId of exerciseIds) {
          if (getExerciseForUser(db, exId, user.id)) {
            markStmt.run(user.id, dateKey, exId, now);
          }
        }

        db.prepare(
          'UPDATE users SET last_workout_mood = ?, updated_at = ? WHERE id = ?'
        ).run(mood, now, user.id);

        const refreshedUser = getUserById(db, user.id)!;
        const intermediateState = buildUserState(db, refreshedUser, dateKey);

        insertNotification(db, {
          id: `notif_done_${crypto.randomUUID()}`,
          userId: user.id,
          title: `Hoàn thành: ${workoutTitle}`,
          body: `Tuyệt lắm ${refreshedUser.display_name}! Bạn đã hoàn thành ${body.completedExercises}/${body.totalExercises} bài tập trong ${body.durationMinutes} phút (${mood}).`,
          icon: 'check_circle',
          accent: 'blush',
          isRead: false,
          createdAt: now,
        });

        const milestoneTime = new Date(Date.now() + 1).toISOString();
        if (
          intermediateState.totalSessions === 1 &&
          !hasNotificationTitle(db, user.id, 'Hoàn thành buổi tập đầu tiên!')
        ) {
          insertNotification(db, {
            id: `notif_first_${crypto.randomUUID()}`,
            userId: user.id,
            title: 'Hoàn thành buổi tập đầu tiên!',
            body: 'Chúc mừng bạn đã mở khóa cột mốc đầu tiên cùng mèo Mochi. Cứ giữ nhịp nhẹ nhàng mỗi ngày nhé!',
            icon: 'celebration',
            accent: 'tertiary',
            isRead: false,
            createdAt: milestoneTime,
          });
        }

        if (
          intermediateState.streakDays >= 7 &&
          !hasNotificationTitle(db, user.id, 'Mở khóa huy hiệu: Chuỗi 7 ngày bền bỉ!')
        ) {
          insertNotification(db, {
            id: `notif_streak7_${crypto.randomUUID()}`,
            userId: user.id,
            title: 'Mở khóa huy hiệu: Chuỗi 7 ngày bền bỉ!',
            body: 'Bạn đã duy trì chuỗi 7 ngày liên tiếp rồi. Mèo Mochi tự hào về sự kiên trì của bạn lắm!',
            icon: 'local_fire_department',
            accent: 'tertiary',
            isRead: false,
            createdAt: milestoneTime,
          });
        }

        if (
          intermediateState.totalMinutes >= 100 &&
          !hasNotificationTitle(db, user.id, 'Cột mốc mới: 100 phút vận động!')
        ) {
          insertNotification(db, {
            id: `notif_100m_${crypto.randomUUID()}`,
            userId: user.id,
            title: 'Cột mốc mới: 100 phút vận động!',
            body: 'Bạn đã tích lũy đủ 100 phút chăm sóc bản thân cùng SakuraGym!',
            icon: 'military_tech',
            accent: 'mist',
            isRead: false,
            createdAt: milestoneTime,
          });
        }

        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }

      const finalUser = getUserById(db, user.id)!;
      const session = {
        id: sessionId,
        workoutTitle,
        durationMinutes: body.durationMinutes,
        completedExercises: body.completedExercises,
        totalExercises: body.totalExercises,
        exerciseIds,
        mood,
        dateKey,
        createdAt: now,
      };

      res.status(201).json({
        session,
        userState: buildUserState(db, finalUser, dateKey),
        notifications: listNotificationsForUser(db, user.id),
      });
    })
  );

  router.delete(
    '/sessions/:id',
    wrap((req, res) => {
      const { user } = requireAuthenticatedUser(db, req);
      const todayDateKey = normalizeDateKey(req.query.dateKey);
      const result = db
        .prepare('DELETE FROM workout_sessions WHERE id = ? AND user_id = ?')
        .run(req.params.id, user.id);

      if (result.changes === 0) {
        throw new HttpError(404, 'Không tìm thấy buổi tập.');
      }

      res.json({
        ok: true,
        userState: buildUserState(db, user, todayDateKey),
      });
    })
  );

  router.get(
    '/notifications',
    wrap((req, res) => {
      const { user } = requireAuthenticatedUser(db, req);
      res.json({
        notifications: listNotificationsForUser(db, user.id),
        unreadNotificationIds: getUnreadNotificationIds(db, user.id),
      });
    })
  );

  router.patch(
    '/notifications/:id/read',
    wrap((req, res) => {
      const { user } = requireAuthenticatedUser(db, req);
      const result = db
        .prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?')
        .run(req.params.id, user.id);

      if (result.changes === 0) {
        throw new HttpError(404, 'Không tìm thấy thông báo.');
      }

      const notifications = listNotificationsForUser(db, user.id);
      const notification = notifications.find((n) => n.id === req.params.id);
      res.json({
        notification,
        unreadNotificationIds: getUnreadNotificationIds(db, user.id),
      });
    })
  );

  router.post(
    '/notifications/read-all',
    wrap((req, res) => {
      const { user } = requireAuthenticatedUser(db, req);
      db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(user.id);
      res.json({ unreadNotificationIds: [] });
    })
  );

  router.delete(
    '/notifications/:id',
    wrap((req, res) => {
      const { user } = requireAuthenticatedUser(db, req);
      const result = db
        .prepare('DELETE FROM notifications WHERE id = ? AND user_id = ?')
        .run(req.params.id, user.id);

      if (result.changes === 0) {
        throw new HttpError(404, 'Không tìm thấy thông báo.');
      }

      res.json({
        ok: true,
        unreadNotificationIds: getUnreadNotificationIds(db, user.id),
      });
    })
  );

  router.get(
    '/chat/messages',
    wrap((req, res) => {
      const { user } = requireAuthenticatedUser(db, req);
      res.json({ messages: listChatMessagesForUser(db, user.id) });
    })
  );

  router.delete(
    '/chat/messages',
    wrap((req, res) => {
      const { user } = requireAuthenticatedUser(db, req);
      const now = new Date().toISOString();

      db.exec('BEGIN');
      try {
        db.prepare('DELETE FROM chat_messages WHERE user_id = ?').run(user.id);
        insertChatMessage(db, {
          id: `chat_welcome_${crypto.randomUUID()}`,
          userId: user.id,
          role: 'mochi',
          text: `Chào ${user.display_name}! Mình đã làm mới cuộc trò chuyện rồi nè. Hôm nay bạn muốn Mochi hỗ trợ bài tập hay tư thế nào?`,
          isError: false,
          createdAt: now,
        });
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }

      res.json({ messages: listChatMessagesForUser(db, user.id) });
    })
  );

  router.post(
    '/mochi-chat',
    wrap(async (req, res) => {
      const { user } = requireAuthenticatedUser(db, req);
      const body = (req.body ?? {}) as Record<string, unknown>;
      const message = typeof body.message === 'string' ? body.message.trim() : '';

      if (!message) {
        throw new HttpError(400, 'Vui lòng nhập câu hỏi cho mèo Mochi.');
      }
      if (message.length > 1000) {
        throw new HttpError(400, 'Câu hỏi hơi dài, bạn rút gọn dưới 1000 ký tự nhé.');
      }

      const userMsgId = `chat_u_${crypto.randomUUID()}`;
      const userMessage = insertChatMessage(db, {
        id: userMsgId,
        userId: user.id,
        role: 'user',
        text: message,
        isError: false,
        createdAt: new Date().toISOString(),
      });

      const { reply, aiMode } = await generateMochiReply(db, user, message, userMsgId);

      const mochiMessage = insertChatMessage(db, {
        id: `chat_m_${crypto.randomUUID()}`,
        userId: user.id,
        role: 'mochi',
        text: reply,
        isError: false,
        createdAt: new Date(Date.now() + 1).toISOString(),
      });

      res.json({
        userMessage,
        mochiMessage,
        reply,
        aiMode,
      });
    })
  );

  return router;
}
