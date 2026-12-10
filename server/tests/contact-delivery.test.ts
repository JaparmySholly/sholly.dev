import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createCaptchaChallenge } from '../src/utils/captcha';
import { submitContactMessage } from '../src/services/contactService';
import { env } from '../src/config/env';
import type { SendEmailInput, SendEmailResult } from '../src/services/emailService';
import { resolveContactFeedback } from '../../client/src/lib/contactFeedback';

interface MockContactRecord {
  id: string;
  name: string;
  email: string;
  message: string;
  ipHash: string | null;
  emailNotified: boolean;
  createdAt: Date;
}

function createMockContactDb() {
  const records = new Map<string, MockContactRecord>();
  const callOrder: string[] = [];

  const db = {
    contactMessage: {
      create: async ({ data }: { data: Omit<MockContactRecord, 'id' | 'createdAt'> }) => {
        callOrder.push('db.create');
        const record: MockContactRecord = {
          id: crypto.randomUUID(),
          ...data,
          createdAt: new Date(),
        };
        records.set(record.id, record);
        return record;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<MockContactRecord>;
      }) => {
        callOrder.push('db.update');
        const existing = records.get(where.id);
        if (!existing) throw new Error('Record not found');
        Object.assign(existing, data);
        return existing;
      },
    },
  };

  return { db: db as any, records, callOrder };
}

function solveChallenge() {
  const challenge = createCaptchaChallenge();
  const match = challenge.question.match(/(\d+)\s*([+\-*×])\s*(\d+)/);
  if (!match) {
    throw new Error(`Unexpected CAPTCHA question format: ${challenge.question}`);
  }
  const a = Number(match[1]);
  const op = match[2];
  const b = Number(match[3]);
  const answer = op === '+' ? a + b : op === '-' ? a - b : a * b;
  return { token: challenge.token, answer: String(answer) };
}

describe('Contact Form Email Delivery & Failure Handling', () => {
  it('saves enquiry first, sends SMTP email to info@japarmysholly.dev with visitor Reply-To, and marks emailNotified=true', async () => {
    const { db, records, callOrder } = createMockContactDb();
    const sentPayloads: SendEmailInput[] = [];
    const prevTo = env.contactToEmail;
    const prevFrom = env.contactFromEmail;

    env.contactToEmail = 'info@japarmysholly.dev';
    env.contactFromEmail = 'info@japarmysholly.dev';

    try {
      const captcha = solveChallenge();
      const result = await submitContactMessage(
        {
          name: 'Ada Lovelace',
          email: '  Ada.Lovelace@Example.COM ',
          message: 'Hello Pamilerin, I would like to discuss a security architecture audit.',
          captchaToken: captcha.token,
          captchaAnswer: captcha.answer,
          ip: '203.0.113.10',
        },
        {
          db,
          sendEmailFn: async (input: SendEmailInput): Promise<SendEmailResult> => {
            callOrder.push('smtp.send');
            sentPayloads.push(input);
            return { sent: true, id: '<msg-001@japarmysholly.dev>', provider: 'smtp' };
          },
        }
      );

      assert.equal(result.statusCode, 201);
      assert.equal(result.success, true);
      assert.equal(result.saved, true);
      assert.equal(result.emailNotified, true);
      assert.ok(result.id);

      // Verify order: saved to MySQL BEFORE SMTP send, then updated to emailNotified=true
      assert.deepEqual(callOrder, ['db.create', 'smtp.send', 'db.update']);

      const savedRecord = records.get(result.id);
      assert.ok(savedRecord);
      assert.equal(savedRecord.emailNotified, true);

      // Verify exact recipient, sender, and visitor Reply-To
      assert.equal(sentPayloads.length, 1);
      assert.equal(sentPayloads[0].to, 'info@japarmysholly.dev');
      assert.equal(sentPayloads[0].from, 'Portfolio <info@japarmysholly.dev>');
      assert.equal(sentPayloads[0].replyTo, 'ada.lovelace@example.com');
    } finally {
      env.contactToEmail = prevTo;
      env.contactFromEmail = prevFrom;
    }
  });

  it('preserves database record (emailNotified=false) and returns HTTP 202 warning on SMTP authentication failure', async () => {
    const { db, records } = createMockContactDb();
    const captcha = solveChallenge();

    const result = await submitContactMessage(
      {
        name: 'Grace Hopper',
        email: 'grace@example.com',
        message: 'Testing SMTP authentication failure handling for contact submissions.',
        captchaToken: captcha.token,
        captchaAnswer: captcha.answer,
        ip: '203.0.113.11',
      },
      {
        db,
        sendEmailFn: async (): Promise<SendEmailResult> => ({
          sent: false,
          provider: 'smtp',
          error: 'Invalid login: 535 Incorrect authentication data',
        }),
      }
    );

    assert.equal(result.statusCode, 202);
    assert.equal(result.success, false);
    assert.equal(result.saved, true);
    assert.equal(result.emailNotified, false);
    assert.match(result.message, /saved/i);
    assert.match(result.message, /do not need to submit it again/i);
    assert.match(result.message, /info@japarmysholly\.dev/i);

    assert.equal(records.size, 1);
    const savedRecord = records.get(result.id!);
    assert.ok(savedRecord);
    assert.equal(savedRecord.emailNotified, false);
  });

  it('preserves database record (emailNotified=false) and returns HTTP 202 warning on SMTP connection failure', async () => {
    const { db, records } = createMockContactDb();
    const captcha = solveChallenge();

    const result = await submitContactMessage(
      {
        name: 'Alan Turing',
        email: 'alan@example.com',
        message: 'Testing SMTP connection timeout handling for contact submissions.',
        captchaToken: captcha.token,
        captchaAnswer: captcha.answer,
        ip: '203.0.113.12',
      },
      {
        db,
        sendEmailFn: async (): Promise<SendEmailResult> => ({
          sent: false,
          provider: 'smtp',
          error: 'connect ETIMEDOUT premium82.web-hosting.com:465',
        }),
      }
    );

    assert.equal(result.statusCode, 202);
    assert.equal(result.success, false);
    assert.equal(result.saved, true);
    assert.equal(result.emailNotified, false);

    assert.equal(records.size, 1);
    const savedRecord = records.get(result.id!);
    assert.ok(savedRecord);
    assert.equal(savedRecord.emailNotified, false);
  });

  it('maps backend responses into distinct frontend success and notification-failure warning states', () => {
    const delivered = resolveContactFeedback({
      success: true,
      saved: true,
      emailNotified: true,
      message: 'Your message has been transmitted successfully. I will respond shortly.',
    });
    assert.equal(delivered.type, 'success');
    assert.match(delivered.text, /transmitted successfully/i);

    const savedButNotifiedFailed = resolveContactFeedback({
      success: false,
      saved: true,
      emailNotified: false,
      message:
        'Your enquiry has been saved, so you do not need to submit it again. However, the instant email notification could not be delivered right now.',
    });
    assert.equal(savedButNotifiedFailed.type, 'warning');
    assert.notEqual(savedButNotifiedFailed.type, 'success');
    assert.match(savedButNotifiedFailed.text, /saved/i);
    assert.match(savedButNotifiedFailed.text, /do not need to submit it again/i);
  });
});
