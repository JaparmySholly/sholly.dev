import crypto from 'node:crypto';
import { env } from '../config/env';

const MIN_BRIDGE_SECRET_LEN = 32;
const BRIDGE_ISSUE_PATH = '/api/v1/auth/bridge/issue';
const BRIDGE_REVOKE_PATH = '/api/v1/auth/bridge/revoke';

export class ShollyBridgeError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ShollyBridgeError';
    this.status = status;
  }
}

function getBridgeConfig(): { baseUrl: string; secret: string } {
  const baseUrl = (process.env.SHOLLY_API_BASE_URL ?? env.shollyApiBaseUrl).trim().replace(/\/+$/, '');
  const secret = (process.env.SHOLLY_ADMIN_BRIDGE_SECRET ?? env.shollyAdminBridgeSecret).trim();
  const adminSecret = (process.env.ADMIN_API_SECRET ?? env.adminApiSecret).trim();
  const blogSecret = (process.env.BLOG_INTEGRATION_SECRET ?? env.blogIntegrationSecret).trim();

  if (!baseUrl || !/^https?:\/\//i.test(baseUrl)) {
    throw new ShollyBridgeError(503, 'SHOLLY_API_BASE_URL is not configured on the server.');
  }
  if (
    secret.length < MIN_BRIDGE_SECRET_LEN ||
    /^(CHANGE_ME|YOUR_|REPLACE_)/i.test(secret) ||
    (adminSecret && secret === adminSecret) ||
    (blogSecret && secret === blogSecret)
  ) {
    throw new ShollyBridgeError(503, 'SHOLLY_ADMIN_BRIDGE_SECRET is not properly configured.');
  }
  return { baseUrl, secret };
}

export function buildShollyBridgeHeaders(
  secret: string,
  method: string,
  path: string,
  rawBody: string
): Record<string, string> {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const nonce = crypto.randomBytes(16).toString('hex');
  const bodyHash = crypto.createHash('sha256').update(rawBody, 'utf8').digest('hex');
  const canonical = `${method.toUpperCase()}\n${path}\n${timestamp}\n${nonce}\n${bodyHash}`;
  const sig = crypto.createHmac('sha256', secret).update(canonical, 'utf8').digest('hex');

  return {
    'Content-Type': 'application/json',
    'X-Sholly-Timestamp': timestamp,
    'X-Sholly-Nonce': nonce,
    'X-Sholly-Signature': `sha256=${sig}`,
  };
}

export async function requestShollyBridgeCode(input: {
  ownerEmail: string;
  adminSessionId: string;
  adminExpiresAt: number;
}): Promise<{ exchangeCode: string; expiresIn: number }> {
  const { baseUrl, secret } = getBridgeConfig();
  const rawBody = JSON.stringify({
    owner_email: input.ownerEmail.trim().toLowerCase(),
    admin_session_id: input.adminSessionId,
    admin_expires_at: new Date(input.adminExpiresAt).toISOString(),
  });
  const headers = buildShollyBridgeHeaders(secret, 'POST', BRIDGE_ISSUE_PATH, rawBody);

  let res: Response;
  try {
    res = await fetch(`${baseUrl}${BRIDGE_ISSUE_PATH}`, {
      method: 'POST',
      headers,
      body: rawBody,
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new ShollyBridgeError(502, 'Unable to reach SHOLLY AI backend for SSO exchange.');
  }

  const data = (await res.json().catch(() => null)) as
    | { exchange_code?: string; expires_in?: number; detail?: string }
    | null;

  if (!res.ok || !data?.exchange_code) {
    throw new ShollyBridgeError(
      res.status >= 400 && res.status < 600 ? res.status : 502,
      data?.detail || `SHOLLY SSO exchange rejected (HTTP ${res.status}).`
    );
  }

  return {
    exchangeCode: data.exchange_code,
    expiresIn: Number(data.expires_in) || 30,
  };
}

/**
 * Best-effort server-to-server revocation of bridged SHOLLY sessions on Admin logout.
 * Never throws so Admin logout always completes cleanly even if SHOLLY is unreachable.
 */
export async function revokeShollyBridgeSession(adminSessionId: string): Promise<boolean> {
  if (!adminSessionId) return false;
  let cfg: { baseUrl: string; secret: string };
  try {
    cfg = getBridgeConfig();
  } catch {
    return false;
  }

  const rawBody = JSON.stringify({ admin_session_id: adminSessionId });
  const headers = buildShollyBridgeHeaders(cfg.secret, 'POST', BRIDGE_REVOKE_PATH, rawBody);

  try {
    const res = await fetch(`${cfg.baseUrl}${BRIDGE_REVOKE_PATH}`, {
      method: 'POST',
      headers,
      body: rawBody,
      signal: AbortSignal.timeout(5_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
