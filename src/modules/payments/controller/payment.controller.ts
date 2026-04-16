import { Router, Request, Response } from 'express';
import { PaymentService } from '../service/payment.service';
import { AuthenticatedRequest, requireAuth } from '../../../shared/middleware';
import { formatCurrency } from '../../../shared/utils';

const router = Router();
const paymentService = new PaymentService();

router.post('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { fromAccountId, toAccountId, amount, currency, description, recipientName } = req.body;
    const payment = await paymentService.processPayment(fromAccountId, toAccountId, amount, currency, {
      description,
      recipientName,
      alertEmail: req.user?.email,
      alertUserName: req.user?.email,
    });
    res.status(201).json({
      ...payment,
      formattedAmount: formatCurrency(payment.amount, payment.currency),
    });
  } catch (error: any) {
    res.status(400).json({ code: 'PAYMENT_FAILED', message: error.message });
  }
});

router.get('/fees', (req: Request, res: Response) => {
  const amount = parseFloat(req.query.amount as string);
  if (isNaN(amount) || amount <= 0) {
    return res.status(400).json({ code: 'INVALID_AMOUNT', message: 'Amount must be a positive number' });
  }
  const fees = paymentService.calculateFees(amount);
  res.json({
    amount,
    fee: fees.fee,
    total: fees.total,
    formattedFee: formatCurrency(fees.fee, 'USD'),
    formattedTotal: formatCurrency(fees.total, 'USD'),
  });
});

router.get('/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const payment = await paymentService.getPayment(req.params.id);
    if (!payment) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Payment not found' });
    }
    res.json(payment);
  } catch (error: any) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: error.message });
  }
});

router.post('/:id/refund', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const payment = await paymentService.refundPayment(req.params.id);
    res.json(payment);
  } catch (error: any) {
    res.status(400).json({ code: 'REFUND_FAILED', message: error.message });
  }
});

export default router;
