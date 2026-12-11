import type {
  AiMode,
  AppNotification,
  AuthResponse,
  AuthUserSummary,
  BootstrapResponse,
  ChatMessage,
  CreateExercisePayload,
  CreateSessionPayload,
  Exercise,
  SakuraUserState,
  UpdateProfilePayload,
  WorkoutSession,
} from '../types/api';
import {
  getStoredSessionToken,
  localBackend,
  setStoredSessionToken,
} from './localBackend';

export type StorageMode = 'server' | 'device';

const SERVER_URL_STORAGE_KEY = 'sakuragym_server_url_v1';

export { getStoredSessionToken, setStoredSessionToken };

function readEnvApiBaseUrl(): string {
  try {
    const meta = import.meta as unknown as { env?: Record<string, string | undefined> };
    return (meta.env?.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function getServerBaseUrl(): string {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(SERVER_URL_STORAGE_KEY);
      if (saved && saved.trim().length > 0) {
        return saved.trim().replace(/\/+$/, '');
      }
    }
  } catch {
    // Ignore storage access errors
  }
  return readEnvApiBaseUrl();
}

export function setServerBaseUrl(url: string): void {
  const normalized = url.trim().replace(/\/+$/, '');
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (normalized) {
        window.localStorage.setItem(SERVER_URL_STORAGE_KEY, normalized);
      } else {
        window.localStorage.removeItem(SERVER_URL_STORAGE_KEY);
      }
    }
  } catch {
    // Ignore storage access errors
  }
}

export function isStandaloneDeviceRuntime(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      window.location?.protocol === 'sakuragym:' &&
      !getServerBaseUrl()
    );
  } catch {
    return false;
  }
}

let activeStorageMode: StorageMode = isStandaloneDeviceRuntime() ? 'device' : 'server';

export function getStorageMode(): StorageMode {
  return activeStorageMode;
}

function shouldUseLocalBackend(): boolean {
  return isStandaloneDeviceRuntime() || activeStorageMode === 'device';
}

class ApiHttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const baseUrl = getServerBaseUrl();
  const fullUrl = `${baseUrl}${path}`;
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const token = getStoredSessionToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(fullUrl, {
      ...init,
      headers,
      credentials: baseUrl ? 'omit' : 'include',
    });
  } catch {
    throw new ApiHttpError(
      'Không thể kết nối tới máy chủ SakuraGym. Vui lòng kiểm tra kết nối mạng.',
      0
    );
  }

  let data: unknown = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  } else {
    try {
      const text = await response.text();
      if (text) {
        data = JSON.parse(text);
      }
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const errObj = data as { error?: unknown; message?: unknown } | null;
    const serverMessage =
      typeof errObj?.error === 'string' && errObj.error.trim()
        ? errObj.error
        : typeof errObj?.message === 'string' && errObj.message.trim()
          ? errObj.message
          : null;

    throw new ApiHttpError(
      serverMessage || `Yêu cầu thất bại (mã ${response.status}). Vui lòng thử lại.`,
      response.status
    );
  }

  return data as T;
}

export async function verifyServerHealth(serverUrl: string): Promise<void> {
  const cleanUrl = serverUrl.trim().replace(/\/+$/, '');
  if (!/^https?:\/\/.+/.test(cleanUrl)) {
    throw new Error('Địa chỉ máy chủ phải bắt đầu bằng http:// hoặc https://');
  }

  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${cleanUrl}/api/health`, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Máy chủ phản hồi lỗi (${res.status}).`);
    }
    const data = (await res.json()) as { ok?: boolean };
    if (!data?.ok) {
      throw new Error('Máy chủ không phản hồi đúng định dạng SakuraGym.');
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Quá thời gian kết nối tới máy chủ. Vui lòng kiểm tra lại địa chỉ.');
    }
    throw new Error(
      err instanceof Error
        ? err.message
        : 'Không thể kết nối tới máy chủ này. Vui lòng kiểm tra lại.'
    );
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
}

export const api = {
  async bootstrap(dateKey?: string): Promise<BootstrapResponse> {
    if (isStandaloneDeviceRuntime()) {
      activeStorageMode = 'device';
      return localBackend.bootstrap(dateKey);
    }

    const query = dateKey ? `?dateKey=${encodeURIComponent(dateKey)}` : '';
    try {
      const data = await request<BootstrapResponse>(`/api/bootstrap${query}`, {
        method: 'GET',
      });
      activeStorageMode = 'server';
      if (data.sessionToken) {
        setStoredSessionToken(data.sessionToken);
      }
      return data;
    } catch (err) {
      // Transparently fall back to persistent on-device storage when offline or running in static bundle
      if (err instanceof ApiHttpError && (err.status === 0 || err.status >= 500 || err.status === 404)) {
        activeStorageMode = 'device';
        return localBackend.bootstrap(dateKey);
      }
      activeStorageMode = 'device';
      return localBackend.bootstrap(dateKey);
    }
  },

  async register(email: string, password: string, displayName?: string): Promise<AuthResponse> {
    if (shouldUseLocalBackend()) {
      return localBackend.register(email, password, displayName);
    }
    const data = await request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, displayName }),
    });
    if (data.sessionToken) {
      setStoredSessionToken(data.sessionToken);
    }
    return data;
  },

  async login(email: string, password: string): Promise<AuthResponse> {
    if (shouldUseLocalBackend()) {
      return localBackend.login(email, password);
    }
    const data = await request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (data.sessionToken) {
      setStoredSessionToken(data.sessionToken);
    }
    return data;
  },

  async logout(): Promise<{ ok: boolean }> {
    if (shouldUseLocalBackend()) {
      return localBackend.logout();
    }
    try {
      return await request<{ ok: boolean }>('/api/auth/logout', {
        method: 'POST',
      });
    } finally {
      setStoredSessionToken(null);
    }
  },

  async updateProfile(patch: UpdateProfilePayload): Promise<{
    authUser: AuthUserSummary;
    userState: SakuraUserState;
    notifications: AppNotification[];
  }> {
    if (shouldUseLocalBackend()) {
      return localBackend.updateProfile(patch);
    }
    return request('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async resetJourney(): Promise<{
    userState: SakuraUserState;
    sessions: WorkoutSession[];
    notifications: AppNotification[];
  }> {
    if (shouldUseLocalBackend()) {
      return localBackend.resetJourney();
    }
    return request('/api/profile/reset', {
      method: 'POST',
    });
  },

  async createExercise(payload: CreateExercisePayload): Promise<{ exercise: Exercise }> {
    if (shouldUseLocalBackend()) {
      return localBackend.createExercise(payload);
    }
    return request('/api/exercises', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteExercise(id: string): Promise<{ ok: boolean }> {
    if (shouldUseLocalBackend()) {
      return localBackend.deleteExercise(id);
    }
    return request(`/api/exercises/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async toggleFavorite(exerciseId: string): Promise<{ favoriteExerciseIds: string[] }> {
    if (shouldUseLocalBackend()) {
      return localBackend.toggleFavorite(exerciseId);
    }
    return request(`/api/favorites/${encodeURIComponent(exerciseId)}/toggle`, {
      method: 'POST',
    });
  },

  async toggleTodayExercise(
    exerciseId: string,
    dateKey?: string
  ): Promise<{ completedTodayIds: string[] }> {
    if (shouldUseLocalBackend()) {
      return localBackend.toggleTodayExercise(exerciseId, dateKey);
    }
    return request(`/api/today-exercises/${encodeURIComponent(exerciseId)}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ dateKey }),
    });
  },

  async createSession(payload: CreateSessionPayload): Promise<{
    session: WorkoutSession;
    userState: SakuraUserState;
    notifications: AppNotification[];
  }> {
    if (shouldUseLocalBackend()) {
      return localBackend.createSession(payload);
    }
    return request('/api/sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteSession(sessionId: string): Promise<{ ok: boolean; userState: SakuraUserState }> {
    if (shouldUseLocalBackend()) {
      return localBackend.deleteSession(sessionId);
    }
    return request(`/api/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
    });
  },

  async markNotificationRead(id: string): Promise<{
    notification: AppNotification;
    unreadNotificationIds: string[];
  }> {
    if (shouldUseLocalBackend()) {
      return localBackend.markNotificationRead(id);
    }
    return request(`/api/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
    });
  },

  async markAllNotificationsRead(): Promise<{ unreadNotificationIds: string[] }> {
    if (shouldUseLocalBackend()) {
      return localBackend.markAllNotificationsRead();
    }
    return request('/api/notifications/read-all', {
      method: 'POST',
    });
  },

  async deleteNotification(id: string): Promise<{
    ok: boolean;
    unreadNotificationIds: string[];
  }> {
    if (shouldUseLocalBackend()) {
      return localBackend.deleteNotification(id);
    }
    return request(`/api/notifications/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async sendChatMessage(message: string): Promise<{
    userMessage: ChatMessage;
    mochiMessage: ChatMessage;
    reply: string;
    aiMode: AiMode;
  }> {
    if (shouldUseLocalBackend()) {
      return localBackend.sendChatMessage(message);
    }
    return request('/api/mochi-chat', {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  },

  async clearChatMessages(): Promise<{ messages: ChatMessage[] }> {
    if (shouldUseLocalBackend()) {
      return localBackend.clearChatMessages();
    }
    return request('/api/chat/messages', {
      method: 'DELETE',
    });
  },
};
