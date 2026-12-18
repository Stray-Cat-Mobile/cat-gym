import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  HttpError,
  loginWithCredentials as loginWithCredentialsDb,
  provisionGuestUser,
  registerOrUpgradeUser as registerOrUpgradeUserDb,
} from './auth.ts';
import {
  buildUserState,
  getExerciseForUser,
  getUnreadNotificationIds,
  getUserById,
  insertChatMessage as insertChatMessageDb,
  insertNotification,
  listChatMessagesForUser,
  listExercisesForUser,
  listNotificationsForUser,
  listSessionsForUser,
  mapAuthUser,
  mapExerciseRow,
  normalizeDateKey,
  openDatabase,
  type UserRow,
} from './db.ts';
import {
  parseCreateExerciseInput,
  parseCreateSessionInput,
  parseProfileUpdate,
  validateSessionsMonth,
  type AppStore,
  type AuthSessionBundle,
} from './store.ts';

function resolveByToken(
  db: DatabaseSync,
  token: string | null
): { user: UserRow; token: string } | null {
  if (!token) return null;

  const sessionRow = db
    .prepare('SELECT token, user_id, expires_at FROM auth_sessions WHERE token = ?')
    .get(token) as { token: string; user_id: string; expires_at: string } | undefined;

  if (!sessionRow) return null;
  if (Date.parse(sessionRow.expires_at) <= Date.now()) {
    db.prepare('DELETE FROM auth_sessions WHERE token = ?').run(token);
    return null;
  }

  const user = getUserById(db, sessionRow.user_id);
  if (!user) return null;
  return { user, token };
}

function buildAuthBundle(
  db: DatabaseSync,
  user: UserRow,
  token: string,
  todayDateKey: string
): AuthSessionBundle {
  return {
    user,
    token,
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

export function createSqliteStore(dbPath?: string): AppStore & { db: DatabaseSync } {
  const db = openDatabase(dbPath);

  return {
    dbType: 'sqlite',
    db,

    close() {
      db.close();
    },

    async bootstrap(token, todayDateKey) {
      const normalizedDate = normalizeDateKey(todayDateKey);
      db.prepare('DELETE FROM auth_sessions WHERE expires_at <= ?').run(new Date().toISOString());
      const resolved = resolveByToken(db, token);
      const { user, token: activeToken } = resolved ?? provisionGuestUser(db);
      return buildAuthBundle(db, user, activeToken, normalizedDate);
    },

    async resolveAuthenticatedUser(token) {
      return resolveByToken(db, token);
    },

    async registerOrUpgradeUser(params) {
      const normalizedDate = normalizeDateKey(params.todayDateKey);
      const resolved = resolveByToken(db, params.token);
      const { user, token } = await registerOrUpgradeUserDb(db, {
        currentUser: resolved?.user ?? null,
        email: params.email,
        password: params.password,
        displayName: params.displayName,
      });
      return buildAuthBundle(db, user, token, normalizedDate);
    },

    async loginWithCredentials(params) {
      const normalizedDate = normalizeDateKey(params.todayDateKey);
      db.prepare('DELETE FROM auth_sessions WHERE expires_at <= ?').run(new Date().toISOString());
      const { user, token } = await loginWithCredentialsDb(db, {
        email: params.email,
        password: params.password,
      });
      return buildAuthBundle(db, user, token, normalizedDate);
    },

    async logoutSession(token) {
      if (token) {
        db.prepare('DELETE FROM auth_sessions WHERE token = ?').run(token);
      }
    },

    async updateProfile(userId, body, todayDateKey) {
      const user = getUserById(db, userId);
      if (!user) {
        throw new HttpError(404, 'Không tìm thấy tài khoản.');
      }
      const normalizedDate = normalizeDateKey(todayDateKey);
      const parsed = parseProfileUpdate(user, body);

      const updates: string[] = [];
      const values: Array<string | number> = [];

      if (parsed.displayName !== undefined) {
        updates.push('display_name = ?');
        values.push(parsed.displayName);
      }
      if (parsed.goal !== undefined) {
        updates.push('goal = ?');
        values.push(parsed.goal);
      }
      if (parsed.weeklyFrequency !== undefined) {
        updates.push('weekly_frequency = ?');
        values.push(parsed.weeklyFrequency);
      }
      if (parsed.sessionMinutes !== undefined) {
        updates.push('session_minutes = ?');
        values.push(parsed.sessionMinutes);
      }
      if (parsed.reminderEnabled !== undefined) {
        updates.push('reminder_enabled = ?');
        values.push(parsed.reminderEnabled ? 1 : 0);
      }
      if (parsed.reminderTime !== undefined) {
        updates.push('reminder_time = ?');
        values.push(parsed.reminderTime);
      }
      if (parsed.mochiTipsEnabled !== undefined) {
        updates.push('mochi_tips_enabled = ?');
        values.push(parsed.mochiTipsEnabled ? 1 : 0);
      }
      if (parsed.themeMode !== undefined) {
        updates.push('theme_mode = ?');
        values.push(parsed.themeMode);
      }
      if (parsed.onboardingCompleted !== undefined) {
        updates.push('onboarding_completed = ?');
        values.push(parsed.onboardingCompleted ? 1 : 0);
      }

      const now = new Date().toISOString();
      db.exec('BEGIN');
      try {
        if (updates.length > 0) {
          updates.push('updated_at = ?');
          values.push(now, user.id);
          db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...values);
        }

        if (parsed.becameOnboarded) {
          insertNotification(db, {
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
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }

      const updatedUser = getUserById(db, user.id)!;
      return {
        authUser: mapAuthUser(updatedUser),
        userState: buildUserState(db, updatedUser, normalizedDate),
        notifications: listNotificationsForUser(db, user.id),
      };
    },

    async resetJourney(userId, todayDateKey) {
      const user = getUserById(db, userId);
      if (!user) {
        throw new HttpError(404, 'Không tìm thấy tài khoản.');
      }
      const normalizedDate = normalizeDateKey(todayDateKey);
      const now = new Date().toISOString();

      db.exec('BEGIN');
      try {
        db.prepare(
          `UPDATE users
           SET onboarding_completed = 0, last_workout_mood = 'Vừa sức', updated_at = ?
           WHERE id = ?`
        ).run(now, userId);
        db.prepare('DELETE FROM workout_sessions WHERE user_id = ?').run(userId);
        db.prepare('DELETE FROM daily_exercise_completions WHERE user_id = ?').run(userId);
        db.prepare('DELETE FROM notifications WHERE user_id = ?').run(userId);

        insertNotification(db, {
          id: `notif_reset_${crypto.randomUUID()}`,
          userId,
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

      const updatedUser = getUserById(db, userId)!;
      return {
        userState: buildUserState(db, updatedUser, normalizedDate),
        sessions: [],
        notifications: listNotificationsForUser(db, userId),
      };
    },

    async listExercises(userId) {
      return listExercisesForUser(db, userId);
    },

    async createExercise(userId, body) {
      const parsed = parseCreateExerciseInput(body);
      const id = `custom_${crypto.randomUUID()}`;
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
        userId,
        parsed.name,
        parsed.group,
        parsed.groupLabel,
        parsed.icon,
        parsed.summaryLine,
        parsed.todayMeta,
        parsed.description,
        parsed.sets,
        parsed.repsLabel,
        parsed.restSeconds,
        parsed.heroImage,
        parsed.muscleImage,
        JSON.stringify(parsed.targetMuscles),
        JSON.stringify(parsed.steps),
        parsed.mochiTip,
        createdAt
      );

      const createdRow = getExerciseForUser(db, id, userId)!;
      return mapExerciseRow(createdRow);
    },

    async deleteExercise(userId, exerciseId) {
      const existing = db
        .prepare('SELECT id, owner_id FROM exercises WHERE id = ?')
        .get(exerciseId) as { id: string; owner_id: string | null } | undefined;

      if (!existing) {
        throw new HttpError(404, 'Không tìm thấy bài tập.');
      }
      if (!existing.owner_id || existing.owner_id !== userId) {
        throw new HttpError(403, 'Bạn chỉ có thể xoá bài tập do chính mình tạo.');
      }

      db.prepare('DELETE FROM exercises WHERE id = ? AND owner_id = ?').run(exerciseId, userId);
    },

    async toggleFavorite(userId, exerciseId) {
      const user = getUserById(db, userId);
      if (!user) {
        throw new HttpError(404, 'Không tìm thấy tài khoản.');
      }
      const exercise = getExerciseForUser(db, exerciseId, userId);
      if (!exercise) {
        throw new HttpError(404, 'Không tìm thấy bài tập.');
      }

      const existing = db
        .prepare('SELECT 1 FROM user_favorites WHERE user_id = ? AND exercise_id = ?')
        .get(userId, exerciseId);

      if (existing) {
        db.prepare('DELETE FROM user_favorites WHERE user_id = ? AND exercise_id = ?').run(
          userId,
          exerciseId
        );
      } else {
        db.prepare(
          'INSERT INTO user_favorites (user_id, exercise_id, created_at) VALUES (?, ?, ?)'
        ).run(userId, exerciseId, new Date().toISOString());
      }

      const updated = buildUserState(db, user);
      return { favoriteExerciseIds: updated.favoriteExerciseIds };
    },

    async toggleTodayExercise(userId, exerciseId, dateKey) {
      const user = getUserById(db, userId);
      if (!user) {
        throw new HttpError(404, 'Không tìm thấy tài khoản.');
      }
      const normalizedDate = normalizeDateKey(dateKey);
      const exercise = getExerciseForUser(db, exerciseId, userId);
      if (!exercise) {
        throw new HttpError(404, 'Không tìm thấy bài tập.');
      }

      const existing = db
        .prepare(
          'SELECT 1 FROM daily_exercise_completions WHERE user_id = ? AND date_key = ? AND exercise_id = ?'
        )
        .get(userId, normalizedDate, exerciseId);

      if (existing) {
        db.prepare(
          'DELETE FROM daily_exercise_completions WHERE user_id = ? AND date_key = ? AND exercise_id = ?'
        ).run(userId, normalizedDate, exerciseId);
      } else {
        db.prepare(
          `INSERT INTO daily_exercise_completions (user_id, date_key, exercise_id, completed_at)
           VALUES (?, ?, ?, ?)`
        ).run(userId, normalizedDate, exerciseId, new Date().toISOString());
      }

      const updated = buildUserState(db, user, normalizedDate);
      return { completedTodayIds: updated.completedTodayIds };
    },

    async listSessions(userId, month) {
      const validatedMonth = validateSessionsMonth(month);
      return listSessionsForUser(db, userId, validatedMonth);
    },

    async createSession(userId, body) {
      const parsed = parseCreateSessionInput(body);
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
          userId,
          parsed.workoutTitle,
          parsed.durationMinutes,
          parsed.completedExercises,
          parsed.totalExercises,
          JSON.stringify(parsed.exerciseIds),
          parsed.mood,
          parsed.dateKey,
          now
        );

        const markStmt = db.prepare(
          `INSERT OR IGNORE INTO daily_exercise_completions (user_id, date_key, exercise_id, completed_at)
           VALUES (?, ?, ?, ?)`
        );
        for (const exId of parsed.exerciseIds) {
          if (getExerciseForUser(db, exId, userId)) {
            markStmt.run(userId, parsed.dateKey, exId, now);
          }
        }

        db.prepare('UPDATE users SET last_workout_mood = ?, updated_at = ? WHERE id = ?').run(
          parsed.mood,
          now,
          userId
        );

        const refreshedUser = getUserById(db, userId)!;
        const intermediateState = buildUserState(db, refreshedUser, parsed.dateKey);

        insertNotification(db, {
          id: `notif_done_${crypto.randomUUID()}`,
          userId,
          title: `Hoàn thành: ${parsed.workoutTitle}`,
          body: `Tuyệt lắm ${refreshedUser.display_name}! Bạn đã hoàn thành ${parsed.completedExercises}/${parsed.totalExercises} bài tập trong ${parsed.durationMinutes} phút (${parsed.mood}).`,
          icon: 'check_circle',
          accent: 'blush',
          isRead: false,
          createdAt: now,
        });

        const milestoneTime = new Date(Date.now() + 1).toISOString();
        if (
          intermediateState.totalSessions === 1 &&
          !hasNotificationTitle(db, userId, 'Hoàn thành buổi tập đầu tiên!')
        ) {
          insertNotification(db, {
            id: `notif_first_${crypto.randomUUID()}`,
            userId,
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
          !hasNotificationTitle(db, userId, 'Mở khóa huy hiệu: Chuỗi 7 ngày bền bỉ!')
        ) {
          insertNotification(db, {
            id: `notif_streak7_${crypto.randomUUID()}`,
            userId,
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
          !hasNotificationTitle(db, userId, 'Cột mốc mới: 100 phút vận động!')
        ) {
          insertNotification(db, {
            id: `notif_100m_${crypto.randomUUID()}`,
            userId,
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

      const finalUser = getUserById(db, userId)!;
      const session = {
        id: sessionId,
        workoutTitle: parsed.workoutTitle,
        durationMinutes: parsed.durationMinutes,
        completedExercises: parsed.completedExercises,
        totalExercises: parsed.totalExercises,
        exerciseIds: parsed.exerciseIds,
        mood: parsed.mood,
        dateKey: parsed.dateKey,
        createdAt: now,
      };

      return {
        session,
        userState: buildUserState(db, finalUser, parsed.dateKey),
        notifications: listNotificationsForUser(db, userId),
      };
    },

    async deleteSession(userId, sessionId, todayDateKey) {
      const user = getUserById(db, userId);
      if (!user) {
        throw new HttpError(404, 'Không tìm thấy tài khoản.');
      }
      const normalizedDate = normalizeDateKey(todayDateKey);
      const result = db
        .prepare('DELETE FROM workout_sessions WHERE id = ? AND user_id = ?')
        .run(sessionId, userId);

      if (result.changes === 0) {
        throw new HttpError(404, 'Không tìm thấy buổi tập.');
      }

      return {
        userState: buildUserState(db, user, normalizedDate),
      };
    },

    async listNotifications(userId) {
      return {
        notifications: listNotificationsForUser(db, userId),
        unreadNotificationIds: getUnreadNotificationIds(db, userId),
      };
    },

    async markNotificationRead(userId, notificationId) {
      const result = db
        .prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?')
        .run(notificationId, userId);

      if (result.changes === 0) {
        throw new HttpError(404, 'Không tìm thấy thông báo.');
      }

      const notifications = listNotificationsForUser(db, userId);
      const notification = notifications.find((n) => n.id === notificationId)!;
      return {
        notification,
        unreadNotificationIds: getUnreadNotificationIds(db, userId),
      };
    },

    async markAllNotificationsRead(userId) {
      db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(userId);
    },

    async deleteNotification(userId, notificationId) {
      const result = db
        .prepare('DELETE FROM notifications WHERE id = ? AND user_id = ?')
        .run(notificationId, userId);

      if (result.changes === 0) {
        throw new HttpError(404, 'Không tìm thấy thông báo.');
      }

      return {
        unreadNotificationIds: getUnreadNotificationIds(db, userId),
      };
    },

    async listChatMessages(userId) {
      return listChatMessagesForUser(db, userId);
    },

    async clearChatMessages(user) {
      const now = new Date().toISOString();

      db.exec('BEGIN');
      try {
        db.prepare('DELETE FROM chat_messages WHERE user_id = ?').run(user.id);
        insertChatMessageDb(db, {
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

      return listChatMessagesForUser(db, user.id);
    },

    async insertChatMessage(params) {
      return insertChatMessageDb(db, params);
    },

    async getMochiContext(userId, todayDateKey) {
      const user = getUserById(db, userId);
      if (!user) {
        throw new HttpError(404, 'Không tìm thấy tài khoản.');
      }
      const normalizedDate = normalizeDateKey(todayDateKey);
      return {
        userState: buildUserState(db, user, normalizedDate),
        exercises: listExercisesForUser(db, user.id),
        recentSessions: listSessionsForUser(db, user.id).slice(0, 5),
        history: listChatMessagesForUser(db, user.id),
      };
    },
  };
}
