import { TransactionService } from '../service/transaction.service';
import { TransactionRepository } from '../repository/transaction.repository';
import {
  startOfDayInTimeZone,
  endOfDayExclusiveInTimeZone,
} from '../../../shared/utils/dates';

describe('TransactionService', () => {
  let service: TransactionService;

  beforeEach(() => {
    service = new TransactionService();
  });

  describe('recordTransaction', () => {
    it('should create a new transaction', async () => {
      const txn = await service.recordTransaction(
        'ACC-12345678',
        'credit',
        100,
        'USD',
        'Test deposit',
        'income'
      );
      expect(txn.amount).toBe(100);
      expect(txn.type).toBe('credit');
    });
  });

  describe('getTransactionHistory', () => {
    it('should return paginated results', async () => {
      // Create some transactions
      for (let i = 0; i < 5; i++) {
        await service.recordTransaction('ACC-12345678', 'debit', 10 + i, 'USD', `Txn ${i}`, 'food');
      }

      const result = await service.getTransactionHistory('ACC-12345678', 1, 3);
      expect(result.data.length).toBeLessThanOrEqual(3);
      expect(result.total).toBe(5);
    });
  });
});

/**
 * These tests exercise the repository directly because the service's
 * in-memory store is shared across suites; using the repository lets us
 * hand-craft `timestamp` values at precise UTC instants that correspond
 * to near-midnight local times in the caller's timezone.
 *
 * They regression-test issue #392: a date range query for a caller whose
 * "January" runs in America/New_York must include a transaction at
 * 23:59 local on Jan 31 (which is 04:59 UTC on Feb 1) and must exclude
 * one at 00:00 local on Feb 1 (05:00 UTC on Feb 1).
 */
describe('TransactionRepository.findByDateRange (issue #392)', () => {
  const repo = new TransactionRepository();
  const acc = 'ACC-TZ-TEST';

  async function record(at: Date) {
    const txn = await repo.create({
      accountId: acc,
      type: 'debit',
      amount: 1,
      currency: 'USD',
      description: 'tz test',
      category: 'test',
    });
    // Override the auto-assigned timestamp so we can place transactions at
    // exact UTC instants. Casting via `unknown` keeps us off `any`.
    (txn as unknown as { timestamp: Date }).timestamp = at;
    return txn;
  }

  it('includes a transaction at 23:59 local on the last day of the range', async () => {
    const tz = 'America/New_York';
    // 23:59 EST on 2025-01-31 == 04:59 UTC on 2025-02-01 (EST == UTC-5).
    const near = new Date('2025-02-01T04:59:00.000Z');
    await record(near);

    const start = startOfDayInTimeZone('2025-01-01', tz);
    const end = endOfDayExclusiveInTimeZone('2025-01-31', tz);

    const results = await repo.findByDateRange(acc, start, end);
    expect(results.some((t) => t.timestamp.getTime() === near.getTime())).toBe(true);
  });

  it('excludes a transaction at 00:00 local on the day after the range', async () => {
    const tz = 'America/New_York';
    // 00:00 EST on 2025-02-01 == 05:00 UTC on 2025-02-01.
    const justAfter = new Date('2025-02-01T05:00:00.000Z');
    await record(justAfter);

    const start = startOfDayInTimeZone('2025-01-01', tz);
    const end = endOfDayExclusiveInTimeZone('2025-01-31', tz);

    const results = await repo.findByDateRange(acc, start, end);
    expect(results.some((t) => t.timestamp.getTime() === justAfter.getTime())).toBe(
      false
    );
  });

  it('handles DST spring-forward boundaries (America/New_York, 2025-03-09)', async () => {
    const tz = 'America/New_York';
    // 23:30 EDT on 2025-03-09 == 03:30 UTC on 2025-03-10 (EDT == UTC-4).
    const lateOnDstDay = new Date('2025-03-10T03:30:00.000Z');
    await record(lateOnDstDay);

    const start = startOfDayInTimeZone('2025-03-09', tz);
    const end = endOfDayExclusiveInTimeZone('2025-03-09', tz);

    const results = await repo.findByDateRange(acc, start, end);
    expect(
      results.some((t) => t.timestamp.getTime() === lateOnDstDay.getTime())
    ).toBe(true);
  });

  it('handles DST fall-back boundaries (America/New_York, 2025-11-02)', async () => {
    const tz = 'America/New_York';
    // 23:30 EST on 2025-11-02 == 04:30 UTC on 2025-11-03. The day is
    // 25 hours long in local time; the exclusive end must still include it.
    const lateOnDstDay = new Date('2025-11-03T04:30:00.000Z');
    await record(lateOnDstDay);

    const start = startOfDayInTimeZone('2025-11-02', tz);
    const end = endOfDayExclusiveInTimeZone('2025-11-02', tz);

    const results = await repo.findByDateRange(acc, start, end);
    expect(
      results.some((t) => t.timestamp.getTime() === lateOnDstDay.getTime())
    ).toBe(true);
  });

  it('treats the upper bound as exclusive (transactions at `end` are not returned)', async () => {
    const tz = 'UTC';
    const atEnd = new Date('2025-02-01T00:00:00.000Z');
    await record(atEnd);

    const start = startOfDayInTimeZone('2025-01-01', tz);
    const end = endOfDayExclusiveInTimeZone('2025-01-31', tz);

    const results = await repo.findByDateRange(acc, start, end);
    expect(results.some((t) => t.timestamp.getTime() === atEnd.getTime())).toBe(
      false
    );
  });

  it('defaults to UTC when no timezone is provided', async () => {
    const inRange = new Date('2025-01-15T12:00:00.000Z');
    await record(inRange);

    const start = startOfDayInTimeZone('2025-01-01');
    const end = endOfDayExclusiveInTimeZone('2025-01-31');

    const results = await repo.findByDateRange(acc, start, end);
    expect(results.some((t) => t.timestamp.getTime() === inRange.getTime())).toBe(true);
  });
});
