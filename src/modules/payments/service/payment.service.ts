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
}
