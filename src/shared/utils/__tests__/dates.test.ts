import {
  startOfDayInTimeZone,
  endOfDayExclusiveInTimeZone,
} from '../dates';

describe('startOfDayInTimeZone', () => {
  it('interprets a bare date as midnight UTC by default', () => {
    expect(startOfDayInTimeZone('2025-01-31').toISOString()).toBe(
      '2025-01-31T00:00:00.000Z'
    );
  });

  it('interprets a bare date as midnight in the given IANA zone (EST, UTC-5)', () => {
    // EST is UTC-5 in January (no DST); midnight EST == 05:00 UTC.
    expect(
      startOfDayInTimeZone('2025-01-31', 'America/New_York').toISOString()
    ).toBe('2025-01-31T05:00:00.000Z');
  });

  it('handles positive offsets (Asia/Tokyo, UTC+9)', () => {
    expect(
      startOfDayInTimeZone('2025-01-31', 'Asia/Tokyo').toISOString()
    ).toBe('2025-01-30T15:00:00.000Z');
  });
});

describe('endOfDayExclusiveInTimeZone', () => {
  it('returns midnight UTC of the next day by default', () => {
    expect(endOfDayExclusiveInTimeZone('2025-01-31').toISOString()).toBe(
      '2025-02-01T00:00:00.000Z'
    );
  });

  it('returns midnight of the next local day for EST (UTC-5 in winter)', () => {
    // End of Jan 31 EST == start of Feb 1 EST == 05:00 UTC on Feb 1.
    expect(
      endOfDayExclusiveInTimeZone('2025-01-31', 'America/New_York').toISOString()
    ).toBe('2025-02-01T05:00:00.000Z');
  });

  it('respects DST across spring-forward (America/New_York, 2025-03-09)', () => {
    // On 2025-03-09 the zone jumps from EST (UTC-5) to EDT (UTC-4) at 02:00
    // local, so the calendar day is 23 hours long. start-of-day is 05:00 UTC,
    // end-exclusive (next day midnight EDT) is 04:00 UTC on 2025-03-10.
    const start = startOfDayInTimeZone('2025-03-09', 'America/New_York');
    const endExcl = endOfDayExclusiveInTimeZone('2025-03-09', 'America/New_York');
    expect(start.toISOString()).toBe('2025-03-09T05:00:00.000Z');
    expect(endExcl.toISOString()).toBe('2025-03-10T04:00:00.000Z');
    // Confirm the 23-hour calendar day.
    expect(endExcl.getTime() - start.getTime()).toBe(23 * 60 * 60 * 1000);
  });

  it('respects DST across fall-back (America/New_York, 2025-11-02)', () => {
    // On 2025-11-02 the zone falls back from EDT (UTC-4) to EST (UTC-5),
    // yielding a 25-hour day.
    const start = startOfDayInTimeZone('2025-11-02', 'America/New_York');
    const endExcl = endOfDayExclusiveInTimeZone('2025-11-02', 'America/New_York');
    expect(start.toISOString()).toBe('2025-11-02T04:00:00.000Z');
    expect(endExcl.toISOString()).toBe('2025-11-03T05:00:00.000Z');
    expect(endExcl.getTime() - start.getTime()).toBe(25 * 60 * 60 * 1000);
  });
});
