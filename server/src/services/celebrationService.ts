import crypto from 'node:crypto';
import { prisma } from '../config/database';

export const NEW_YEAR_2027_CAMPAIGN = 'new-year-2027';

export interface CelebrationEntryDb {
  celebrationEntry?: {
    create: (args: {
      data: { campaign: string; visitorHash: string };
    }) => Promise<{ id: string }>;
    count: (args: { where: { campaign: string } }) => Promise<number>;
  };
  $executeRawUnsafe?: (query: string, ...values: unknown[]) => Promise<number>;
  $queryRawUnsafe?: <T = unknown>(query: string, ...values: unknown[]) => Promise<T>;
}

const CREATE_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS \`celebration_entries\` (
    \`id\` CHAR(36) NOT NULL,
    \`campaign\` VARCHAR(64) NOT NULL DEFAULT 'new-year-2027',
    \`visitor_hash\` CHAR(64) NOT NULL,
    \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE INDEX \`celebration_entries_campaign_visitor_hash_key\`(\`campaign\`, \`visitor_hash\`),
    INDEX \`celebration_entries_campaign_idx\`(\`campaign\`),
    PRIMARY KEY (\`id\`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
`;

let tableEnsured = false;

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
  const record = err as { code?: unknown; meta?: { code?: unknown }; message?: unknown };
  if (record.code === 'P2002') return true;
  if (record.meta?.code === '1062') return true;
  if (typeof record.message === 'string' && record.message.includes('Duplicate entry')) {
    return true;
  }
  return false;
}

function isMissingTableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as { code?: unknown; meta?: { code?: unknown }; message?: unknown };
  if (record.code === 'P2021') return true;
  if (record.meta?.code === '1146') return true;
  if (
    typeof record.message === 'string' &&
    (record.message.includes("doesn't exist") ||
      record.message.includes('does not exist in the current database'))
  ) {
    return true;
  }
  return false;
}

async function ensureCelebrationTable(db: CelebrationEntryDb): Promise<void> {
  if (tableEnsured || typeof db.$executeRawUnsafe !== 'function') return;
  await db.$executeRawUnsafe(CREATE_TABLE_SQL);
  tableEnsured = true;
}

async function countEntriesRawOrPrisma(
  campaign: string,
  db: CelebrationEntryDb
): Promise<number> {
  if (db.celebrationEntry && typeof db.celebrationEntry.count === 'function') {
    return db.celebrationEntry.count({ where: { campaign } });
  }
  if (typeof db.$queryRawUnsafe === 'function') {
    const rows = await db.$queryRawUnsafe<Array<{ total: bigint | number }>>(
      'SELECT COUNT(*) AS total FROM `celebration_entries` WHERE `campaign` = ?',
      campaign
    );
    return Number(rows?.[0]?.total ?? 0);
  }
  throw new Error('CelebrationEntry database delegate is unavailable.');
}

async function insertEntryRawOrPrisma(
  campaign: string,
  visitorHash: string,
  db: CelebrationEntryDb
): Promise<void> {
  if (db.celebrationEntry && typeof db.celebrationEntry.create === 'function') {
    await db.celebrationEntry.create({
      data: { campaign, visitorHash },
    });
    return;
  }
  if (typeof db.$executeRawUnsafe === 'function') {
    const id = crypto.randomUUID();
    await db.$executeRawUnsafe(
      'INSERT INTO `celebration_entries` (`id`, `campaign`, `visitor_hash`) VALUES (?, ?, ?)',
      id,
      campaign,
      visitorHash
    );
    return;
  }
  throw new Error('CelebrationEntry database delegate is unavailable.');
}

export async function getCelebrationEntryCount(
  campaign = NEW_YEAR_2027_CAMPAIGN,
  db: CelebrationEntryDb = prisma
): Promise<{ campaign: string; count: number }> {
  try {
    const count = await countEntriesRawOrPrisma(campaign, db);
    return { campaign, count };
  } catch (err) {
    if (isMissingTableError(err) && typeof db.$executeRawUnsafe === 'function') {
      await ensureCelebrationTable(db);
      const count = await countEntriesRawOrPrisma(campaign, db);
      return { campaign, count };
    }
    throw err;
  }
}

export async function recordCelebrationEntry(
  visitorId: string,
  campaign = NEW_YEAR_2027_CAMPAIGN,
  db: CelebrationEntryDb = prisma
): Promise<{ campaign: string; count: number; counted: boolean }> {
  const visitorHash = hashAnonymousVisitorId(campaign, visitorId);
  let counted = false;

  const attemptInsert = async () => {
    try {
      await insertEntryRawOrPrisma(campaign, visitorHash, db);
      counted = true;
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        counted = false;
        return;
      }
      throw err;
    }
  };

  try {
    await attemptInsert();
  } catch (err) {
    if (isMissingTableError(err) && typeof db.$executeRawUnsafe === 'function') {
      await ensureCelebrationTable(db);
      await attemptInsert();
    } else {
      throw err;
    }
  }

  const count = await countEntriesRawOrPrisma(campaign, db);
  return { campaign, count, counted };
}
