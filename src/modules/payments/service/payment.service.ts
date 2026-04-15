import { v4 as uuidv4 } from 'uuid';
import { Payment } from '../../../shared/types';
import { AccountService } from '../../accounts/service/account.service';

// In-memory payment store
const payments: Map<string, Payment> = new Map();
const accountService = new AccountService();

export class PaymentService {
  /**
   * Process a payment between two accounts.
   * Debits the source account and credits the destination account.
   */
  async processPayment(
    fromAccountId: string,
    toAccountId: string,
    amount: number,
    currency: string,
    description?: string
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

    return payment;
  }

  /**
   * Calculate the total fees for a payment.
   * Fee structure: 2.9% + $0.30 per transaction (standard processing fee).
   *
   * All arithmetic is performed in integer cents to avoid
   * floating-point precision errors.
   */
  calculateFees(amount: number): { fee: number; total: number } {
    const amountCents = Math.round(amount * 100);
    const percentageFeeCents = Math.round(amountCents * 0.029);
    const fixedFeeCents = 30;
    const feeCents = percentageFeeCents + fixedFeeCents;
    const totalCents = amountCents + feeCents;
    return { fee: feeCents / 100, total: totalCents / 100 };
  }

  /**
   * Split a bill among N participants.
   * Returns each participant's share including their portion of fees.
   * Uses integer cents to avoid floating-point errors. Any remainder
   * cents are distributed one each to the first participants.
   */
  splitPayment(totalAmount: number, numberOfParticipants: number): number[] {
    const totalCents = Math.round(totalAmount * 100);
    const baseCents = Math.floor(totalCents / numberOfParticipants);
    const remainderCents = totalCents - baseCents * numberOfParticipants;
    return Array.from({ length: numberOfParticipants }, (_, i) => {
      const cents = baseCents + (i < remainderCents ? 1 : 0);
      return cents / 100;
    });
  }

  /**
   * Calculate running balance after a series of transactions.
   * Used for statement generation.
   * Arithmetic is performed in integer cents to avoid precision drift.
   */
  calculateRunningBalance(startingBalance: number, amounts: number[]): number[] {
    const balances: number[] = [];
    let currentCents = Math.round(startingBalance * 100);
    for (const amount of amounts) {
      currentCents = currentCents + Math.round(amount * 100);
      balances.push(currentCents / 100);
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
}
