/**
 * Private Admin-only API client for the SHOLLY AI backend.
 *
 * Security invariants:
 * - Zero API keys, database credentials, or signing secrets in frontend code.
 * - Bridged owner Bearer token is held STRICTLY in module memory (never written to
 *   localStorage or sessionStorage) to minimize XSS exposure and prevent cross-tab reuse.
 * - On page refresh inside /admin, the HttpOnly Portfolio admin_session transparently
 *   re-exchanges a fresh 30-second single-use bridge code without prompting for a second login.
 * - Cleared immediately on Admin logout, 401 expiry, or page unload.
 */

let inMemoryShollyToken: string | null = null;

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

export function hasInMemoryShollyToken(): boolean {
  return Boolean(inMemoryShollyToken);
}

export function clearInMemoryShollyToken(): void {
  inMemoryShollyToken = null;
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
  started_at?: string;
  last_message_at: string | null;
  updated_at: string;
}

export interface ShollyMessage {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  created_at: string;
  metadata?: Record<string, unknown>;
  extra_metadata?: Record<string, unknown>;
}

export interface ShollyAlert {
  id: string;
  alert_type: string;
  title: string;
  details: string | null;
  severity: 'info' | 'warning' | 'critical';
  is_read: boolean;
  is_dismissed?: boolean;
  created_at: string;
}

export interface ShollyNotificationFeed {
  unread_count: number;
  quiet_hours_active: boolean;
  spoken_enabled: boolean;
  browser_enabled: boolean;
  items: ShollyAlert[];
}

export interface ShollyReminder {
  id: string;
  title: string;
  notes: string | null;
  remind_at: string;
  recurrence: 'none' | 'daily' | 'weekdays' | 'weekly';
  status: 'pending' | 'triggered' | 'snoozed' | 'completed' | 'dismissed';
}

export interface ShollyApproval {
  id: string;
  action_type: string;
  description: string;
  status: string;
  requested_at: string;
  decided_at: string | null;
  decision_note: string | null;
  last_error: string | null;
}

export interface ShollyMissionStep {
  id: string;
  step_index: number;
  step_key: string;
  title: string;
  status: string;
  tool_name: string | null;
  requires_approval: boolean;
  output_summary: string | null;
  error_message: string | null;
}

export interface ShollyMission {
  id: string;
  title: string;
  instruction: string;
  status: string;
  final_summary: string | null;
  error_summary: string | null;
  progress: {
    total_steps: number;
    completed_steps: number;
    percent: number;
  };
  steps?: ShollyMissionStep[];
  created_at: string;
  updated_at: string;
}

export interface ShollyGoogleStatus {
  configured: boolean;
  connected: boolean;
  status: string;
  google_email: string | null;
  scopes: string[];
  redirect_uri: string;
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
  if (inMemoryShollyToken) {
    headers['Authorization'] = `Bearer ${inMemoryShollyToken}`;
  } else if (options.requireAuth !== false) {
    throw new ShollyApiError(401, 'Not authenticated with SHOLLY AI.');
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
    throw new ShollyApiError(0, 'Unable to reach the SHOLLY AI backend.');
  }

  if (res.status === 401) {
    inMemoryShollyToken = null;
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

// --- Auth & Bridge ---

export async function shollyRedeemBridgeCode(exchangeCode: string): Promise<ShollyUser> {
  const data = await shollyFetch<{
    access_token: string;
    expires_at: string;
    user: ShollyUser;
  }>('/api/v1/auth/bridge/redeem', {
    method: 'POST',
    body: { exchange_code: exchangeCode },
    requireAuth: false,
  });

  if (!data.user?.is_owner) {
    inMemoryShollyToken = null;
    throw new ShollyApiError(403, 'Owner privileges are required to access SHOLLY AI.');
  }
  inMemoryShollyToken = data.access_token;
  return data.user;
}

export async function shollyCheckSession(): Promise<ShollyUser | null> {
  if (!inMemoryShollyToken) return null;
  try {
    const user = await shollyFetch<ShollyUser>('/api/v1/auth/me');
    if (!user.is_owner) {
      inMemoryShollyToken = null;
      return null;
    }
    return user;
  } catch {
    inMemoryShollyToken = null;
    return null;
  }
}

export async function shollyLogout(): Promise<void> {
  try {
    if (inMemoryShollyToken) {
      await shollyFetch('/api/v1/auth/logout', { method: 'POST' });
    }
  } catch {
    // Always clear in-memory token even if backend is unreachable
  } finally {
    inMemoryShollyToken = null;
  }
}

// --- Conversations & Multi-Chat ---

export async function shollyListConversations(
  options: { includeArchived?: boolean; limit?: number } = {}
): Promise<ShollyConversation[]> {
  const qs = new URLSearchParams();
  if (options.includeArchived) {
    qs.set('include_archived', 'true');
  } else {
    qs.set('archived', 'false');
  }
  qs.set('limit', String(options.limit ?? 60));
  return shollyFetch<ShollyConversation[]>(`/api/v1/conversations?${qs.toString()}`);
}

export async function shollyCreateConversation(title?: string): Promise<ShollyConversation> {
  // Pass undefined title by default so SHOLLY backend auto-generates a meaningful title
  // from the first user message.
  const cleaned = title?.trim();
  return shollyFetch<ShollyConversation>('/api/v1/conversations', {
    method: 'POST',
    body: cleaned ? { title: cleaned } : {},
  });
}

export async function shollyUpdateConversation(
  id: string,
  body: { title?: string; is_archived?: boolean }
): Promise<ShollyConversation> {
  return shollyFetch<ShollyConversation>(`/api/v1/conversations/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body,
  });
}

export async function shollyArchiveConversation(id: string): Promise<ShollyConversation> {
  return shollyFetch<ShollyConversation>(
    `/api/v1/conversations/${encodeURIComponent(id)}/archive`,
    { method: 'POST' }
  );
}

export async function shollyRestoreConversation(id: string): Promise<ShollyConversation> {
  return shollyFetch<ShollyConversation>(
    `/api/v1/conversations/${encodeURIComponent(id)}/restore`,
    { method: 'POST' }
  );
}

export async function shollyClearConversation(id: string): Promise<{ deleted_messages: number }> {
  return shollyFetch<{ deleted_messages: number }>(
    `/api/v1/conversations/${encodeURIComponent(id)}/clear`,
    { method: 'POST' }
  );
}

export async function shollyDeleteConversation(id: string): Promise<void> {
  await shollyFetch<void>(`/api/v1/conversations/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function shollyListMessages(conversationId: string): Promise<ShollyMessage[]> {
  return shollyFetch<ShollyMessage[]>(
    `/api/v1/conversations/${encodeURIComponent(conversationId)}/messages?limit=200`
  );
}

// --- Missions ---

export async function shollyListMissions(): Promise<ShollyMission[]> {
  return shollyFetch<ShollyMission[]>('/api/v1/missions?limit=30');
}

export async function shollyGetMission(id: string): Promise<ShollyMission> {
  return shollyFetch<ShollyMission>(`/api/v1/missions/${encodeURIComponent(id)}`);
}

export async function shollyCreateMission(instruction: string): Promise<ShollyMission> {
  return shollyFetch<ShollyMission>('/api/v1/missions', {
    method: 'POST',
    body: { instruction },
  });
}

export async function shollyStartMission(id: string): Promise<ShollyMission> {
  return shollyFetch<ShollyMission>(`/api/v1/missions/${encodeURIComponent(id)}/start`, {
    method: 'POST',
    body: { background: false },
  });
}

export async function shollyResumeMission(id: string): Promise<ShollyMission> {
  return shollyFetch<ShollyMission>(`/api/v1/missions/${encodeURIComponent(id)}/resume`, {
    method: 'POST',
    body: { background: false },
  });
}

export async function shollyCancelMission(id: string): Promise<ShollyMission> {
  return shollyFetch<ShollyMission>(`/api/v1/missions/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
  });
}

export async function shollyApproveMissionStep(
  runId: string,
  stepId: string
): Promise<ShollyMission> {
  return shollyFetch<ShollyMission>(
    `/api/v1/missions/${encodeURIComponent(runId)}/steps/${encodeURIComponent(stepId)}/approve`,
    { method: 'POST', body: {} }
  );
}

export async function shollyRejectMissionStep(
  runId: string,
  stepId: string
): Promise<ShollyMission> {
  return shollyFetch<ShollyMission>(
    `/api/v1/missions/${encodeURIComponent(runId)}/steps/${encodeURIComponent(stepId)}/reject`,
    { method: 'POST', body: {} }
  );
}

// --- Approvals ---

export async function shollyListApprovals(): Promise<ShollyApproval[]> {
  return shollyFetch<ShollyApproval[]>('/api/v1/approvals?limit=40');
}

export async function shollyApproveApproval(id: string): Promise<ShollyApproval> {
  return shollyFetch<ShollyApproval>(`/api/v1/approvals/${encodeURIComponent(id)}/approve`, {
    method: 'POST',
    body: {},
  });
}

export async function shollyRejectApproval(id: string): Promise<ShollyApproval> {
  return shollyFetch<ShollyApproval>(`/api/v1/approvals/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    body: {},
  });
}

// --- Notifications & Reminders ---

export async function shollyGetNotifications(): Promise<ShollyNotificationFeed> {
  return shollyFetch<ShollyNotificationFeed>('/api/v1/notifications?limit=25');
}

export async function shollyMarkAlertRead(alertId: string): Promise<void> {
  await shollyFetch(`/api/v1/alerts/${encodeURIComponent(alertId)}`, {
    method: 'PATCH',
    body: { is_read: true },
  });
}

export async function shollyDismissAlert(alertId: string): Promise<void> {
  await shollyFetch(`/api/v1/alerts/${encodeURIComponent(alertId)}`, {
    method: 'PATCH',
    body: { is_dismissed: true, is_read: true },
  });
}

export async function shollyMarkAllAlertsRead(): Promise<void> {
  await shollyFetch('/api/v1/alerts/mark-all-read', { method: 'POST' });
}

export async function shollyListReminders(): Promise<ShollyReminder[]> {
  return shollyFetch<ShollyReminder[]>('/api/v1/reminders?limit=40');
}

export async function shollyCreateReminder(body: {
  title: string;
  remind_at: string;
  recurrence?: 'none' | 'daily' | 'weekdays' | 'weekly';
  notes?: string;
}): Promise<ShollyReminder> {
  return shollyFetch<ShollyReminder>('/api/v1/reminders', {
    method: 'POST',
    body,
  });
}

export async function shollyCompleteReminder(id: string): Promise<ShollyReminder> {
  return shollyFetch<ShollyReminder>(`/api/v1/reminders/${encodeURIComponent(id)}/complete`, {
    method: 'POST',
  });
}

export async function shollySnoozeReminder(id: string, minutes = 30): Promise<ShollyReminder> {
  return shollyFetch<ShollyReminder>(`/api/v1/reminders/${encodeURIComponent(id)}/snooze`, {
    method: 'POST',
    body: { minutes },
  });
}

// --- Google OAuth (Read-Only Calendar & Gmail) ---

export async function shollyGetGoogleStatus(): Promise<ShollyGoogleStatus> {
  return shollyFetch<ShollyGoogleStatus>('/api/v1/integrations/google/status');
}

export async function shollyConnectGoogle(): Promise<{ authorization_url: string }> {
  return shollyFetch<{ authorization_url: string }>('/api/v1/integrations/google/connect', {
    method: 'POST',
  });
}

export async function shollyDisconnectGoogle(): Promise<{ disconnected: boolean }> {
  return shollyFetch<{ disconnected: boolean }>('/api/v1/integrations/google/disconnect', {
    method: 'POST',
  });
}

// --- Streaming Chat ---

export async function* shollyStreamMessage(
  conversationId: string,
  content: string,
  options: { clientMessageId?: string; signal?: AbortSignal } = {}
): AsyncGenerator<ShollyStreamEvent, void, unknown> {
  const base = getShollyApiBase();
  if (!base || !inMemoryShollyToken) {
    throw new ShollyApiError(401, 'Authentication required.');
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
    Authorization: `Bearer ${inMemoryShollyToken}`,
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
    inMemoryShollyToken = null;
    throw new ShollyApiError(401, 'SHOLLY session expired. Reconnecting via Admin session…');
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
