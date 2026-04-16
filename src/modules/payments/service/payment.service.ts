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
   * Convert a dollar amount to integer cents to avoid floating-point errors.
   * Uses Math.round to handle any floating-point imprecision from the caller.
   */
  private toCents(amount: number): number {
    return Math.round(amount * 100);
  }

  /**
   * Convert integer cents back to a dollar amount.
   */
  private toDollars(cents: number): number {
    return cents / 100;
  }

  /**
   * Calculate the total fees for a payment.
   * Fee structure: 2.9% + $0.30 per transaction (standard processing fee).
   *
   * All arithmetic is performed in integer cents to avoid floating-point
   * rounding errors on monetary values.
   */
  calculateFees(amount: number): { fee: number; total: number } {
    const amountCents = this.toCents(amount);
    const percentageFeeCents = Math.round(amountCents * 0.029);
    const fixedFeeCents = 30; // $0.30 in cents
    const feeCents = percentageFeeCents + fixedFeeCents;
    const totalCents = amountCents + feeCents;
    return { fee: this.toDollars(feeCents), total: this.toDollars(totalCents) };
  }

  /**
   * Split a bill among N participants.
   * Returns each participant's share including their portion of fees.
   *
   * Uses integer cents so the remainder is distributed one cent at a time
   * to the first participants, ensuring shares always sum to the exact total.
   */
  splitPayment(totalAmount: number, numberOfParticipants: number): number[] {
    const totalCents = this.toCents(totalAmount);
    const baseCents = Math.floor(totalCents / numberOfParticipants);
    const remainderCents = totalCents - baseCents * numberOfParticipants;

    return Array.from({ length: numberOfParticipants }, (_, i) => {
      const shareCents = baseCents + (i < remainderCents ? 1 : 0);
      return this.toDollars(shareCents);
    });
  }

  /**
   * Calculate running balance after a series of transactions.
   * Used for statement generation.
   *
   * Performs all accumulation in integer cents, converting back to
   * dollars for each entry, to prevent floating-point drift.
   */
  calculateRunningBalance(startingBalance: number, amounts: number[]): number[] {
    const balances: number[] = [];
    let currentCents = this.toCents(startingBalance);
    for (const amount of amounts) {
      currentCents = currentCents + this.toCents(amount);
      balances.push(this.toDollars(currentCents));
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
