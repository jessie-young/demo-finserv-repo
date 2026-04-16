import { Router, Response } from 'express';
import { TransactionService } from '../service/transaction.service';
import { AuthenticatedRequest, requireAuth } from '../../../shared/middleware';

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
    const startDate = new Date(req.query.start as string);
    const endDate = new Date(req.query.end as string);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return res.status(400).json({ code: 'INVALID_DATE', message: 'Invalid date format' });
    }

    const transactions = await txnService.getTransactionsByDateRange(accountId, startDate, endDate);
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

router.get('/:accountId/search', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { accountId } = req.params;
    const query = (req.query.q as string) || '';
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 20;

    if (!query.trim()) {
      return res.status(400).json({ code: 'INVALID_QUERY', message: 'Search query is required' });
    }

    const result = await txnService.searchTransactions(accountId, query, page, pageSize);
    res.json({
      ...result,
      hasMore: page < result.totalPages,
    });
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
