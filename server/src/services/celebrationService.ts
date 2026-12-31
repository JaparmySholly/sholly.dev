import crypto from 'node:crypto';
import { prisma } from '../config/database';

export const NEW_YEAR_2027_CAMPAIGN = 'new-year-2027';

export interface CelebrationEntryDb {
  celebrationEntry: {
    create: (args: {
      data: { campaign: string; visitorHash: string };
    }) => Promise<{ id: string }>;
    count: (args: { where: { campaign: string } }) => Promise<number>;
  };
}

export function hashAnonymousVisitorId(
  campaign: string,
  visitorId: string
): string {
  return crypto
    .createHash('sha256')
    .update(`${campaign}:${visitorId.trim()}`)
    .digest('hex');
}

function isUniqueConstraintError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: unknown }).code;
  return code === 'P2002';
}

export async function getCelebrationEntryCount(
  campaign = NEW_YEAR_2027_CAMPAIGN,
  db: CelebrationEntryDb = prisma
): Promise<{ campaign: string; count: number }> {
  const count = await db.celebrationEntry.count({
    where: { campaign },
  });
  return { campaign, count };
}

export async function recordCelebrationEntry(
  visitorId: string,
  campaign = NEW_YEAR_2027_CAMPAIGN,
  db: CelebrationEntryDb = prisma
): Promise<{ campaign: string; count: number; counted: boolean }> {
  const visitorHash = hashAnonymousVisitorId(campaign, visitorId);
  let counted = false;

  try {
    await db.celebrationEntry.create({
      data: {
        campaign,
        visitorHash,
      },
    });
    counted = true;
  } catch (err) {
    if (!isUniqueConstraintError(err)) {
      throw err;
    }
    counted = false;
  }

  const count = await db.celebrationEntry.count({
    where: { campaign },
  });

  return { campaign, count, counted };
}
