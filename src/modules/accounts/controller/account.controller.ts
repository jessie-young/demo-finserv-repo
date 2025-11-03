import { Router, Request, Response } from 'express';
import { AccountService } from '../service/account.service';
import { AuthenticatedRequest, requireAuth } from '../../../shared/middleware';
import { formatCurrency } from '../../../shared/utils';

const router = Router();
const accountService = new AccountService();

router.get('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const accounts = await accountService.getUserAccounts(req.user!.userId);
    const formatted = accounts.map((a) => ({
      ...a,
      formattedBalance: formatCurrency(a.balance, a.currency),
    }));
    res.json(formatted);
  } catch (error: any) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: error.message });
  }
});

router.post('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { name, currency, initialBalance } = req.body;
    const account = await accountService.createAccount(req.user!.userId, name, currency, initialBalance);
    res.status(201).json(account);
  } catch (error: any) {
    res.status(400).json({ code: 'CREATE_FAILED', message: error.message });
  }
});

router.get('/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const account = await accountService.getAccount(req.params.id);
    res.json({
      ...account,
      formattedBalance: formatCurrency(account.balance, account.currency),
    });
  } catch (error: any) {
    res.status(404).json({ code: 'NOT_FOUND', message: error.message });
  }
});

router.post('/:id/credit', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { amount } = req.body;
    const account = await accountService.credit(req.params.id, amount);
    res.json(account);
  } catch (error: any) {
    res.status(400).json({ code: 'CREDIT_FAILED', message: error.message });
  }
});

router.post('/:id/debit', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { amount } = req.body;
    const account = await accountService.debit(req.params.id, amount);
    res.json(account);
  } catch (error: any) {
    res.status(400).json({ code: 'DEBIT_FAILED', message: error.message });
  }
});

export default router;
