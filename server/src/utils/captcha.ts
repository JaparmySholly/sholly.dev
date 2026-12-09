import crypto from 'node:crypto';
import { env } from '../config/env';

const CAPTCHA_TTL_MS = 10 * 60 * 1000; // 10 minutes
const usedNonces = new Map<string, number>();

// Periodically prune expired nonces so memory stays bounded
setInterval(() => {
  const now = Date.now();
  for (const [nonce, exp] of usedNonces.entries()) {
    if (exp < now) usedNonces.delete(nonce);
  }
}, 5 * 60 * 1000).unref();

export interface CaptchaChallenge {
  question: string;
  token: string;
  expiresAt: number;
}

interface CaptchaPayload {
  ans: number;
  exp: number;
  nonce: string;
}

function signPayload(encoded: string): string {
  return crypto
    .createHmac('sha256', env.captchaSecret)
    .update(encoded)
    .digest('base64url');
}

export function createCaptchaChallenge(): CaptchaChallenge {
  let num1 = crypto.randomInt(1, 21);
  let num2 = crypto.randomInt(1, 21);
  const isAddition = crypto.randomInt(0, 2) === 0;
  const operator = isAddition ? '+' : '-';

  if (!isAddition && num1 < num2) {
    [num1, num2] = [num2, num1];
  }

  const answer = isAddition ? num1 + num2 : num1 - num2;
  const expiresAt = Date.now() + CAPTCHA_TTL_MS;
  const payload: CaptchaPayload = {
    ans: answer,
    exp: expiresAt,
    nonce: crypto.randomBytes(12).toString('hex'),
  };

  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signPayload(encoded);

  return {
    question: `${num1} ${operator} ${num2}`,
    token: `${encoded}.${signature}`,
    expiresAt,
  };
}

export function verifyCaptchaAnswer(token: string, userAnswer: string | number): {
  valid: boolean;
  reason?: string;
} {
  if (!token || !token.includes('.')) {
    return { valid: false, reason: 'Invalid verification token. Please refresh and try again.' };
  }

  const [encoded, signature] = token.split('.');
  const expectedSig = signPayload(encoded);

  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, reason: 'Verification signature mismatch. Please refresh and try again.' };
  }

  let payload: CaptchaPayload;
  try {
    payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as CaptchaPayload;
  } catch {
    return { valid: false, reason: 'Malformed verification challenge.' };
  }

  if (Date.now() > payload.exp) {
    return { valid: false, reason: 'Verification challenge expired. Please refresh and try again.' };
  }

  if (usedNonces.has(payload.nonce)) {
    return { valid: false, reason: 'Verification challenge already used. Please refresh and try again.' };
  }

  const parsed = typeof userAnswer === 'number' ? userAnswer : Number.parseInt(String(userAnswer).trim(), 10);
  if (Number.isNaN(parsed) || parsed !== payload.ans) {
    return { valid: false, reason: 'Incorrect verification answer. Please try again.' };
  }

  usedNonces.set(payload.nonce, payload.exp);
  return { valid: true };
}
