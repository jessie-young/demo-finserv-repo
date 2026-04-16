import { v4 as uuidv4 } from 'uuid';
import { Payment } from '../../../shared/types';
import { AccountService } from '../../accounts/service/account.service';
import { NotificationService, LargeTransactionAlertVariables } from '../../notifications/service/notification.service';
import { TransactionService } from '../../transactions/service/transaction.service';
import { formatCurrency } from '../../../shared/utils';

// In-memory payment store
const payments: Map<string, Payment> = new Map();
const accountService = new AccountService();

// Defaults match the thresholds described in the feature spec. Amounts are
// expressed in the payment's currency (dollars for USD, etc.).
const DEFAULT_SINGLE_TRANSACTION_THRESHOLD = 10_000;
const DEFAULT_DAILY_CUMULATIVE_THRESHOLD = 50_000;

function parseThreshold(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export interface PaymentOptions {
  description?: string;
  /**
   * Email address to notify when the payment crosses a large-transaction
   * threshold. When omitted, no alert is sent. Per-account or per-account-type
   * thresholds can be supplied via `thresholds`.
   */
  alertEmail?: string;
  alertUserName?: string;
  recipientName?: string;
  thresholds?: {
    singleTransaction?: number;
    dailyCumulative?: number;
  };
}

export class PaymentService {
  private notificationService: NotificationService;
  private transactionService: TransactionService;

  constructor(
    notificationService: NotificationService = new NotificationService(),
    transactionService: TransactionService = new TransactionService(),
  ) {
    this.notificationService = notificationService;
    this.transactionService = transactionService;
  }

  /**
   * Process a payment between two accounts.
   * Debits the source account and credits the destination account.
   */
  async processPayment(
    fromAccountId: string,
    toAccountId: string,
    amount: number,
    currency: string,
    options: PaymentOptions = {},
  ): Promise<Payment> {
    const payment: Payment = {
      id: uuidv4(),
      fromAccountId,
      toAccountId,
      amount,
      currency,
      status: 'pending',
      initiatedAt: new Date(),
      reference: `PAY-${uuidv4().substring(0, 12).toUpperCase()}`,
    };

    payments.set(payment.id, payment);

    try {
      // Debit source account
      await accountService.debit(fromAccountId, amount);

      // Credit destination account
      await accountService.credit(toAccountId, amount);

      payment.status = 'completed';
      payment.completedAt = new Date();
    } catch (error: any) {
      payment.status = 'failed';
      throw error;
    }

    // Post-transaction hook: emit a large-transaction alert when the amount
    // or the account's daily cumulative activity crosses the configured
    // threshold. Failures here must not fail the payment itself.
    try {
      await this.emitLargeTransactionAlert(payment, options);
    } catch (err) {
      console.error('[large_transaction] notification failed', err);
    }

    return payment;
  }

  /**
   * Calculate the total fees for a payment.
   * Fee structure: 2.9% + $0.30 per transaction (standard processing fee).
   *
   * WARNING: This uses floating point arithmetic on dollar amounts.
   * For financial calculations, amounts should be represented as
   * integer cents to avoid precision errors. For example:
   *   0.1 + 0.2 === 0.30000000000000004 in JavaScript
   */
  calculateFees(amount: number): { fee: number; total: number } {
    const percentageFee = amount * 0.029;
    const fixedFee = 0.30;
    const fee = percentageFee + fixedFee;
    const total = amount + fee;
    return { fee, total };
  }

  /**
   * Split a bill among N participants.
   * Returns each participant's share including their portion of fees.
   */
  splitPayment(totalAmount: number, numberOfParticipants: number): number[] {
    const perPerson = totalAmount / numberOfParticipants;
    return Array(numberOfParticipants).fill(perPerson);
  }

  /**
   * Calculate running balance after a series of transactions.
   * Used for statement generation.
   */
  calculateRunningBalance(startingBalance: number, amounts: number[]): number[] {
    const balances: number[] = [];
    let current = startingBalance;
    for (const amount of amounts) {
      current = current + amount;  // floating point addition
      balances.push(current);
    }
    return balances;
  }

  async getPayment(id: string): Promise<Payment | null> {
    return payments.get(id) || null;
  }

  async getPaymentsByAccount(accountId: string): Promise<Payment[]> {
    return Array.from(payments.values()).filter(
      (p) => p.fromAccountId === accountId || p.toAccountId === accountId
    );
  }

  async refundPayment(paymentId: string): Promise<Payment> {
    const payment = payments.get(paymentId);
    if (!payment) throw new Error('Payment not found');
    if (payment.status !== 'completed') throw new Error('Can only refund completed payments');

    // Reverse the payment
    await accountService.credit(payment.fromAccountId, payment.amount);
    await accountService.debit(payment.toAccountId, payment.amount);

    payment.status = 'refunded';
    return payment;
  }

  /**
   * Check large-transaction thresholds and dispatch an email alert via the
   * notification service when either limit is crossed. Exposed for tests
   * and for callers that want to trigger the check independently.
   */
  async emitLargeTransactionAlert(payment: Payment, options: PaymentOptions = {}): Promise<boolean> {
    if (payment.status !== 'completed' || !options.alertEmail) {
      return false;
    }

    const singleThreshold = options.thresholds?.singleTransaction
      ?? parseThreshold(process.env.LARGE_TRANSACTION_THRESHOLD, DEFAULT_SINGLE_TRANSACTION_THRESHOLD);
    const dailyThreshold = options.thresholds?.dailyCumulative
      ?? parseThreshold(process.env.DAILY_TRANSACTION_THRESHOLD, DEFAULT_DAILY_CUMULATIVE_THRESHOLD);

    const dailyTotal = (await this.transactionService.getDailyTotal(payment.fromAccountId,
      payment.completedAt ?? payment.initiatedAt)) + payment.amount;

    const singleExceeded = payment.amount >= singleThreshold;
    const dailyExceeded = dailyTotal >= dailyThreshold;

    if (!singleExceeded && !dailyExceeded) {
      return false;
    }

    const alertReason = singleExceeded ? 'single' : 'daily-cumulative';
    const variables: LargeTransactionAlertVariables = {
      userName: options.alertUserName ?? 'Customer',
      alertReason,
      amount: formatCurrency(payment.amount, payment.currency),
      fromAccount: payment.fromAccountId,
      toAccount: payment.toAccountId,
      recipientName: options.recipientName ?? payment.toAccountId,
      date: (payment.completedAt ?? payment.initiatedAt).toISOString(),
      reference: payment.reference,
    };

    await this.notificationService.sendLargeTransactionAlert(options.alertEmail, variables);
    return true;
  }
}
