/**
 * Authenticated client for the private SHOLLY AI backend.
 *
 * Security invariants:
 * - Zero API keys, database credentials, or admin secrets are stored in the bundle.
 * - Session token is obtained only via owner email/password login against SHOLLY's
 *   /api/v1/auth/login endpoint and stored strictly in sessionStorage (cleared on logout/401).
 * - Uses Authorization: Bearer <token> for reliable cross-origin HTTPS communication
 *   with strict Origin/CORS enforcement on the SHOLLY FastAPI backend.
 */

const TOKEN_STORAGE_KEY = 'sholly_portfolio_session_token_v1';

// In dev, empty VITE_SHOLLY_API_URL falls back to Vite's /sholly-api proxy (-> 127.0.0.1:8100).
// In production, set VITE_SHOLLY_API_URL to the HTTPS origin of the SHOLLY backend.
export function getShollyApiBase(): string {
  const configured = (import.meta.env.VITE_SHOLLY_API_URL as string | undefined)?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  if (import.meta.env.DEV) {
    return '/sholly-api';
  }
  return '';
}

export function isShollyBackendConfigured(): boolean {
  return Boolean(getShollyApiBase());
}

export function getStoredShollyToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredShollyToken(token: string | null): void {
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota/privacy mode errors
  }
}

export class ShollyApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ShollyApiError';
    this.status = status;
  }
}

export interface ShollyUser {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  is_owner: boolean;
}

export interface ShollyConversation {
  id: string;
  title: string | null;
  channel: string;
  is_archived: boolean;
  last_message_at: string | null;
  updated_at: string;
}

export interface ShollyMessage {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  created_at: string;
  extra_metadata?: Record<string, unknown>;
}

export interface ShollyAlert {
  id: string;
  alert_type: string;
  title: string;
  details: string | null;
  severity: 'info' | 'warning' | 'critical';
  is_read: boolean;
  created_at: string;
}

export interface ShollyNotificationFeed {
  unread_count: number;
  quiet_hours_active: boolean;
  spoken_enabled: boolean;
  browser_enabled: boolean;
  items: ShollyAlert[];
}

export interface ShollyStreamEvent {
  event: string;
  data: Record<string, unknown>;
}

async function shollyFetch<T>(
  path: string,
  options: { method?: string; body?: unknown; signal?: AbortSignal; requireAuth?: boolean } = {}
): Promise<T> {
  const base = getShollyApiBase();
  if (!base) {
    throw new ShollyApiError(
      503,
      'SHOLLY backend URL is not configured (VITE_SHOLLY_API_URL).'
    );
  }
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const token = getStoredShollyToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  } else if (options.requireAuth !== false) {
    throw new ShollyApiError(401, 'Not authenticated.');
  }

  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch {
    throw new ShollyApiError(0, 'Unable to reach the SHOLLY AI backend. Check connection or server status.');
  }

  if (res.status === 401) {
    setStoredShollyToken(null);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    const detail =
      payload && typeof payload === 'object' && 'detail' in payload && typeof payload.detail === 'string'
        ? payload.detail
        : `SHOLLY API error (HTTP ${res.status}).`;
    throw new ShollyApiError(res.status, detail);
  }

  return payload as T;
}

export async function shollyLogin(email: string, password: string): Promise<ShollyUser> {
  const data = await shollyFetch<{
    access_token: string;
    expires_at: string;
    user: ShollyUser;
  }>('/api/v1/auth/login', {
    method: 'POST',
    body: { email, password },
    requireAuth: false,
  });

  if (!data.user?.is_owner) {
    setStoredShollyToken(null);
    throw new ShollyApiError(403, 'Owner privileges are required to access SHOLLY AI.');
  }
  setStoredShollyToken(data.access_token);
  return data.user;
}

export async function shollyCheckSession(): Promise<ShollyUser | null> {
  if (!getStoredShollyToken()) return null;
  try {
    const user = await shollyFetch<ShollyUser>('/api/v1/auth/me');
    if (!user.is_owner) {
      setStoredShollyToken(null);
      return null;
    }
    return user;
  } catch {
    setStoredShollyToken(null);
    return null;
  }
}

export async function shollyLogout(): Promise<void> {
  try {
    if (getStoredShollyToken()) {
      await shollyFetch('/api/v1/auth/logout', { method: 'POST' });
    }
  } catch {
    // Always clear local token even if backend is unreachable
  } finally {
    setStoredShollyToken(null);
  }
}

export async function shollyListConversations(): Promise<ShollyConversation[]> {
  return shollyFetch<ShollyConversation[]>('/api/v1/conversations?archived=false&limit=30');
}

export async function shollyCreateConversation(title?: string): Promise<ShollyConversation> {
  return shollyFetch<ShollyConversation>('/api/v1/conversations', {
    method: 'POST',
    body: { title: title || 'Portfolio Assistant' },
  });
}

export async function shollyListMessages(conversationId: string): Promise<ShollyMessage[]> {
  return shollyFetch<ShollyMessage[]>(
    `/api/v1/conversations/${encodeURIComponent(conversationId)}/messages?limit=100`
  );
}

export async function shollyGetNotifications(): Promise<ShollyNotificationFeed> {
  return shollyFetch<ShollyNotificationFeed>('/api/v1/notifications?limit=15');
}

export async function shollyMarkAlertRead(alertId: string): Promise<void> {
  await shollyFetch(`/api/v1/alerts/${encodeURIComponent(alertId)}`, {
    method: 'PATCH',
    body: { is_read: true },
  });
}

export async function* shollyStreamMessage(
  conversationId: string,
  content: string,
  options: { clientMessageId?: string; signal?: AbortSignal } = {}
): AsyncGenerator<ShollyStreamEvent, void, unknown> {
  const base = getShollyApiBase();
  const token = getStoredShollyToken();
  if (!base || !token) {
    throw new ShollyApiError(401, 'Authentication required.');
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
    Authorization: `Bearer ${token}`,
  };
  if (options.clientMessageId) {
    headers['Idempotency-Key'] = options.clientMessageId;
  }

  const res = await fetch(
    `${base}/api/v1/conversations/${encodeURIComponent(conversationId)}/messages/stream`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        content,
        enable_tools: true,
        client_message_id: options.clientMessageId,
      }),
      signal: options.signal,
    }
  );

  if (res.status === 401) {
    setStoredShollyToken(null);
    throw new ShollyApiError(401, 'Session expired. Please sign in again.');
  }
  if (!res.ok || !res.body) {
    const payload = await res.json().catch(() => null);
    const detail =
      payload && typeof payload === 'object' && 'detail' in payload
        ? String(payload.detail)
        : `Streaming failed (HTTP ${res.status}).`;
    throw new ShollyApiError(res.status, detail);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const chunks = buffer.split('\n\n');
      buffer = chunks.pop() ?? '';

      for (const chunk of chunks) {
        let eventName = 'message';
        const dataLines: string[] = [];
        for (const rawLine of chunk.split('\n')) {
          const line = rawLine.trimEnd();
          if (line.startsWith('event:')) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataLines.push(line.slice(5).trim());
          }
        }
        if (dataLines.length === 0) continue;
        try {
          const parsed = JSON.parse(dataLines.join('\n')) as Record<string, unknown>;
          yield { event: eventName, data: parsed };
        } catch {
          // ignore malformed SSE chunk
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}
