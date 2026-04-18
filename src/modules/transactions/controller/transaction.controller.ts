import { Router, Response } from 'express';
import { TransactionService } from '../service/transaction.service';
import { AuthenticatedRequest, requireAuth } from '../../../shared/middleware';
import {
  startOfDayInTimeZone,
  endOfDayExclusiveInTimeZone,
} from '../../../shared/utils/dates';

// Matches a bare calendar date, e.g. "2025-01-31". Anything else (including
// full ISO timestamps) is treated as-is via the `Date` constructor so we
// don't silently change behavior for existing callers that pass instants.
const CALENDAR_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const router = Router();
const txnService = new TransactionService();

router.get('/:accountId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { accountId } = req.params;
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 20;

    const result = await txnService.getTransactionHistory(accountId, page, pageSize);

    res.json({
      ...result,
      // BUG: Off-by-one in hasMore check — uses <= instead of <
      // When page equals totalPages, there are no more pages, but this
      // returns hasMore: true, causing clients to fetch one extra empty page.
      // Some clients that auto-paginate based on hasMore will loop or show
      // duplicate entries at the boundary.
      hasMore: page <= result.totalPages,
    });
  } catch (error: any) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: error.message });
  }
});

router.get('/:accountId/range', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { accountId } = req.params;
    const startRaw = req.query.start as string | undefined;
    const endRaw = req.query.end as string | undefined;
    const tz = (req.query.tz as string | undefined) || 'UTC';

    if (!startRaw || !endRaw) {
      return res.status(400).json({ code: 'INVALID_DATE', message: 'Missing start or end' });
    }

    // When callers pass bare calendar dates (e.g. "2025-01-31"), interpret
    // them as start-of-day / end-of-day in the caller's timezone so that
    // transactions near midnight local time aren't excluded by the UTC
    // boundary (issue #355). Full ISO instants are passed through unchanged.
    let startInclusive: Date;
    let endExclusive: Date;
    try {
      startInclusive = CALENDAR_DATE_RE.test(startRaw)
        ? startOfDayInTimeZone(startRaw, tz)
        : new Date(startRaw);
      endExclusive = CALENDAR_DATE_RE.test(endRaw)
        ? endOfDayExclusiveInTimeZone(endRaw, tz)
        : new Date(endRaw);
    } catch {
      return res.status(400).json({ code: 'INVALID_DATE', message: 'Invalid timezone or date' });
    }

    if (isNaN(startInclusive.getTime()) || isNaN(endExclusive.getTime())) {
      return res.status(400).json({ code: 'INVALID_DATE', message: 'Invalid date format' });
    }

    const transactions = await txnService.getTransactionsByDateRange(
      accountId,
      startInclusive,
      endExclusive
    );
    res.json({ data: transactions, count: transactions.length });
  } catch (error: any) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: error.message });
  }
});

router.get('/:accountId/categories', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const spending = await txnService.getSpendingByCategory(req.params.accountId);
    res.json(spending);
  } catch (error: any) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: error.message });
  }
});

router.post('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { accountId, type, amount, currency, description, category } = req.body;
    const txn = await txnService.recordTransaction(accountId, type, amount, currency, description, category);
    res.status(201).json(txn);
  } catch (error: any) {
    res.status(400).json({ code: 'CREATE_FAILED', message: error.message });
  }
});

export default router;
