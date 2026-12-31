const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const VISITOR_ID_KEY = 'ny2027-visitor-id';
const ENTRY_RECORDED_KEY = 'ny2027-entry-recorded';

function generateAnonymousId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function getOrCreateAnonymousVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{16,128}$/.test(existing)) {
      return existing;
    }
    const created = generateAnonymousId();
    window.localStorage.setItem(VISITOR_ID_KEY, created);
    return created;
  } catch {
    return generateAnonymousId();
  }
}

function hasRecordedEntryLocally(): boolean {
  try {
    return window.localStorage.getItem(ENTRY_RECORDED_KEY) === 'true';
  } catch {
    return false;
  }
}

function markEntryRecordedLocally(): void {
  try {
    window.localStorage.setItem(ENTRY_RECORDED_KEY, 'true');
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
}

export async function fetchCelebrationCount(): Promise<number | null> {
  try {
    const res = await fetch(`${API_BASE}/api/celebrations/new-year-2027/count`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { count?: unknown };
    if (typeof data.count === 'number' && Number.isFinite(data.count) && data.count >= 0) {
      return Math.floor(data.count);
    }
    return null;
  } catch {
    return null;
  }
}

export async function recordCelebrationEntryOnce(): Promise<number | null> {
  if (hasRecordedEntryLocally()) {
    return fetchCelebrationCount();
  }

  const visitorId = getOrCreateAnonymousVisitorId();
  try {
    const res = await fetch(`${API_BASE}/api/celebrations/new-year-2027/enter`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ visitorId }),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { count?: unknown };
    if (typeof data.count === 'number' && Number.isFinite(data.count) && data.count >= 0) {
      markEntryRecordedLocally();
      return Math.floor(data.count);
    }
    return null;
  } catch {
    return null;
  }
}
