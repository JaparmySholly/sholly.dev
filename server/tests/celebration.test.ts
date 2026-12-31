import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  getCelebrationEntryCount,
  hashAnonymousVisitorId,
  NEW_YEAR_2027_CAMPAIGN,
  recordCelebrationEntry,
  type CelebrationEntryDb,
} from '../src/services/celebrationService';
import { celebrationEntrySchema } from '../src/controllers/celebrationController';

function createMockCelebrationDb(): CelebrationEntryDb {
  const uniqueKeys = new Set<string>();
  const rows: Array<{ id: string; campaign: string; visitorHash: string }> = [];

  return {
    celebrationEntry: {
      create: async ({ data }) => {
        const composite = `${data.campaign}::${data.visitorHash}`;
        if (uniqueKeys.has(composite)) {
          const err = new Error('Unique constraint failed') as Error & {
            code?: string;
          };
          err.code = 'P2002';
          throw err;
        }
        uniqueKeys.add(composite);
        const id = crypto.randomUUID();
        rows.push({
          id,
          campaign: data.campaign,
          visitorHash: data.visitorHash,
        });
        return { id };
      },
      count: async ({ where }) => {
        return rows.filter((r) => r.campaign === where.campaign).length;
      },
    },
  };
}

describe('New Year 2027 celebration entry counter', () => {
  it('starts at zero with no invented initial count', async () => {
    const db = createMockCelebrationDb();
    const initial = await getCelebrationEntryCount(NEW_YEAR_2027_CAMPAIGN, db);
    assert.equal(initial.campaign, 'new-year-2027');
    assert.equal(initial.count, 0);
  });

  it('increments once on first entry and ignores repeated entries from the same visitorId', async () => {
    const db = createMockCelebrationDb();
    const visitorA = crypto.randomUUID();

    const first = await recordCelebrationEntry(
      visitorA,
      NEW_YEAR_2027_CAMPAIGN,
      db
    );
    assert.equal(first.counted, true);
    assert.equal(first.count, 1);

    const repeat1 = await recordCelebrationEntry(
      visitorA,
      NEW_YEAR_2027_CAMPAIGN,
      db
    );
    assert.equal(repeat1.counted, false);
    assert.equal(repeat1.count, 1);

    const repeat2 = await recordCelebrationEntry(
      visitorA,
      NEW_YEAR_2027_CAMPAIGN,
      db
    );
    assert.equal(repeat2.counted, false);
    assert.equal(repeat2.count, 1);
  });

  it('counts multiple distinct browsers/devices separately and returns shared aggregate total', async () => {
    const db = createMockCelebrationDb();
    const visitorA = crypto.randomUUID();
    const visitorB = crypto.randomUUID();
    const visitorC = crypto.randomUUID();

    await recordCelebrationEntry(visitorA, NEW_YEAR_2027_CAMPAIGN, db);
    await recordCelebrationEntry(visitorB, NEW_YEAR_2027_CAMPAIGN, db);
    const third = await recordCelebrationEntry(
      visitorC,
      NEW_YEAR_2027_CAMPAIGN,
      db
    );

    assert.equal(third.counted, true);
    assert.equal(third.count, 3);

    const aggregate = await getCelebrationEntryCount(
      NEW_YEAR_2027_CAMPAIGN,
      db
    );
    assert.equal(aggregate.count, 3);
    assert.equal('visitorHash' in aggregate, false);
  });

  it('hashes visitor identifiers deterministically and never stores raw IDs', () => {
    const id = '550e8400-e29b-41d4-a716-446655440000';
    const hash = hashAnonymousVisitorId(NEW_YEAR_2027_CAMPAIGN, id);
    assert.equal(hash.length, 64);
    assert.notEqual(hash, id);
    assert.equal(hash, hashAnonymousVisitorId(NEW_YEAR_2027_CAMPAIGN, id));
  });

  it('validates anonymous visitorId payloads strictly', () => {
    assert.equal(
      celebrationEntrySchema.safeParse({
        visitorId: crypto.randomUUID(),
      }).success,
      true
    );
    assert.equal(
      celebrationEntrySchema.safeParse({ visitorId: 'short' }).success,
      false
    );
    assert.equal(
      celebrationEntrySchema.safeParse({
        visitorId: 'bad id with spaces and <script>',
      }).success,
      false
    );
    assert.equal(
      celebrationEntrySchema.safeParse({
        visitorId: crypto.randomUUID(),
        count: 999999,
      }).success,
      false
    );
  });

  it('recovers automatically when the celebration_entries table does not exist yet (P2021)', async () => {
    let tableCreated = false;
    const rows: Array<{ campaign: string; visitorHash: string }> = [];
    const mockDb: CelebrationEntryDb = {
      celebrationEntry: {
        create: async ({ data }) => {
          if (!tableCreated) {
            const err = new Error('Table celebration_entries does not exist in the current database') as Error & { code?: string };
            err.code = 'P2021';
            throw err;
          }
          rows.push(data);
          return { id: crypto.randomUUID() };
        },
        count: async ({ where }) => {
          if (!tableCreated) {
            const err = new Error('Table celebration_entries does not exist in the current database') as Error & { code?: string };
            err.code = 'P2021';
            throw err;
          }
          return rows.filter((r) => r.campaign === where.campaign).length;
        },
      },
      $executeRawUnsafe: async (sql: string) => {
        if (sql.includes('CREATE TABLE IF NOT EXISTS')) {
          tableCreated = true;
        }
        return 0;
      },
    };

    const initial = await getCelebrationEntryCount(NEW_YEAR_2027_CAMPAIGN, mockDb);
    assert.equal(tableCreated, true);
    assert.equal(initial.count, 0);

    const entered = await recordCelebrationEntry(
      crypto.randomUUID(),
      NEW_YEAR_2027_CAMPAIGN,
      mockDb
    );
    assert.equal(entered.counted, true);
    assert.equal(entered.count, 1);
  });
});
