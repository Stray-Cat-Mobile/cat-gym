import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { Request, Response } from 'express';
import {
  getUserById,
  insertChatMessage,
  insertNotification,
  type UserRow,
} from './db.ts';

export const SESSION_COOKIE_NAME = 'sakuragym_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SESSION_TTL_SECONDS = Math.floor(SESSION_TTL_MS / 1000);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

export function extractSessionToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token.length > 0) return token;
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  return cookieToken && cookieToken.length > 0 ? cookieToken : null;
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps =
    req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (isHttps && process.env.NODE_ENV === 'production') {
    attrs.push('Secure');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  );
}

export function createAuthSession(db: DatabaseSync, userId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  db.prepare(
    `INSERT INTO auth_sessions (token, user_id, created_at, expires_at)
     VALUES (?, ?, ?, ?)`
  ).run(token, userId, now.toISOString(), expiresAt.toISOString());
  return token;
}

export function resolveAuthenticatedUser(
  db: DatabaseSync,
  req: Request
): { user: UserRow; token: string } | null {
  const token = extractSessionToken(req);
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

export function requireAuthenticatedUser(
  db: DatabaseSync,
  req: Request
): { user: UserRow; token: string } {
  const resolved = resolveAuthenticatedUser(db, req);
  if (!resolved) {
    throw new HttpError(401, 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.');
  }
  return resolved;
}

export function seedWelcomeUserData(
  db: DatabaseSync,
  userId: string,
  displayName: string
): void {
  const now = new Date().toISOString();
  insertNotification(db, {
    id: `notif_welcome_${crypto.randomUUID()}`,
    userId,
    title: 'Chào mừng bạn đến với SakuraGym!',
    body: 'Mèo Mochi đã sẵn sàng đồng hành cùng bạn với những bài tập nhẹ nhàng, an toàn cho người mới mỗi ngày.',
    icon: 'pets',
    accent: 'blush',
    isRead: false,
    createdAt: now,
  });

  insertChatMessage(db, {
    id: `chat_welcome_${crypto.randomUUID()}`,
    userId,
    role: 'mochi',
    text: `Chào ${displayName}! Mình là mèo Mochi. Hôm nay bạn muốn khởi động nhẹ nhàng, hỏi sửa tư thế hay chọn bài tập phù hợp với mục tiêu của mình nào?`,
    isError: false,
    createdAt: now,
  });
}

export function provisionGuestUser(db: DatabaseSync): { user: UserRow; token: string } {
  const userId = `usr_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO users (
        id, email, password_hash, is_guest, display_name, goal,
        weekly_frequency, session_minutes, reminder_enabled, reminder_time,
        mochi_tips_enabled, theme_mode, onboarding_completed, last_workout_mood,
        created_at, updated_at
      ) VALUES (
        ?, NULL, NULL, 1, 'Linh', 'Giữ dáng nhẹ nhàng',
        4, 15, 1, '07:30',
        1, 'light', 0, 'Vừa sức',
        ?, ?
      )`
    ).run(userId, now, now);

    seedWelcomeUserData(db, userId, 'Linh');
    const token = createAuthSession(db, userId);
    db.exec('COMMIT');

    const user = getUserById(db, userId);
    if (!user) {
      throw new Error('Failed to load newly provisioned guest user');
    }
    return { user, token };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function normalizeAndValidateEmail(rawEmail: unknown): string {
  if (typeof rawEmail !== 'string') {
    throw new HttpError(400, 'Vui lòng nhập địa chỉ email hợp lệ.');
  }
  const email = rawEmail.trim().toLowerCase();
  if (!email || email.length > 160 || !EMAIL_REGEX.test(email)) {
    throw new HttpError(400, 'Địa chỉ email chưa đúng định dạng.');
  }
  return email;
}

export function validatePasswordInput(rawPassword: unknown): string {
  if (typeof rawPassword !== 'string' || rawPassword.length < 6) {
    throw new HttpError(400, 'Mật khẩu cần có ít nhất 6 ký tự.');
  }
  if (rawPassword.length > 128) {
    throw new HttpError(400, 'Mật khẩu quá dài (tối đa 128 ký tự).');
  }
  return rawPassword;
}

export function registerOrUpgradeUser(
  db: DatabaseSync,
  params: {
    currentUser: UserRow | null;
    email: unknown;
    password: unknown;
    displayName?: unknown;
  }
): { user: UserRow; token: string } {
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

  const existingEmailUser = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(email) as { id: string } | undefined;

  if (existingEmailUser) {
    throw new HttpError(409, 'Email này đã được đăng ký. Bạn hãy thử đăng nhập nhé!');
  }

  const passwordHash = hashPassword(password);
  const now = new Date().toISOString();

  db.exec('BEGIN');
  try {
    let userId: string;
    if (params.currentUser && params.currentUser.is_guest === 1) {
      userId = params.currentUser.id;
      const finalName = nextDisplayName ?? params.currentUser.display_name;
      db.prepare(
        `UPDATE users
         SET email = ?, password_hash = ?, is_guest = 0, display_name = ?, updated_at = ?
         WHERE id = ?`
      ).run(email, passwordHash, finalName, now, userId);
    } else {
      userId = `usr_${crypto.randomUUID()}`;
      const finalName = nextDisplayName ?? 'Linh';
      db.prepare(
        `INSERT INTO users (
          id, email, password_hash, is_guest, display_name, goal,
          weekly_frequency, session_minutes, reminder_enabled, reminder_time,
          mochi_tips_enabled, theme_mode, onboarding_completed, last_workout_mood,
          created_at, updated_at
        ) VALUES (
          ?, ?, ?, 0, ?, 'Giữ dáng nhẹ nhàng',
          4, 15, 1, '07:30',
          1, 'light', 0, 'Vừa sức',
          ?, ?
        )`
      ).run(userId, email, passwordHash, finalName, now, now);

      seedWelcomeUserData(db, userId, finalName);
    }

    const token = createAuthSession(db, userId);
    db.exec('COMMIT');

    const user = getUserById(db, userId);
    if (!user) {
      throw new Error('Failed to load registered user');
    }
    return { user, token };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function loginWithCredentials(
  db: DatabaseSync,
  params: { email: unknown; password: unknown }
): { user: UserRow; token: string } {
  if (typeof params.email !== 'string' || typeof params.password !== 'string') {
    throw new HttpError(400, 'Vui lòng nhập đầy đủ email và mật khẩu.');
  }
  const email = params.email.trim().toLowerCase();
  const password = params.password;
  if (!email || !password) {
    throw new HttpError(400, 'Vui lòng nhập đầy đủ email và mật khẩu.');
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRow | undefined;
  if (!user || !user.password_hash || !verifyPassword(password, user.password_hash)) {
    throw new HttpError(401, 'Email hoặc mật khẩu chưa đúng.');
  }

  const token = createAuthSession(db, user.id);
  return { user, token };
}

export function logoutSession(db: DatabaseSync, req: Request, res: Response): void {
  const token = extractSessionToken(req);
  if (token) {
    db.prepare('DELETE FROM auth_sessions WHERE token = ?').run(token);
  }
  clearSessionCookie(res);
}
