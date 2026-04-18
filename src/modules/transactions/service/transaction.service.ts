import { Transaction, PaginatedResult } from '../../../shared/types';
import { TransactionRepository } from '../repository/transaction.repository';

const repo = new TransactionRepository();

export class TransactionService {
  async recordTransaction(
    accountId: string,
    type: 'credit' | 'debit',
    amount: number,
    currency: string,
    description: string,
    category: string
  ): Promise<Transaction> {
    return repo.create({
      accountId,
      type,
      amount,
      currency,
      description,
      category,
    });
  }

  async getTransactionHistory(
    accountId: string,
    page: number = 1,
    pageSize: number = 20
  ): Promise<PaginatedResult<Transaction>> {
    return repo.findByAccountId(accountId, page, pageSize);
  }

  /**
   * Fetch transactions whose UTC timestamp falls in the half-open window
   * `[startInclusive, endExclusive)`. Timezone interpretation of the
   * caller-provided calendar range is the controller's responsibility —
   * see `TransactionController` for the `tz` query-param contract.
   */
  async getTransactionsByDateRange(
    accountId: string,
    startInclusive: Date,
    endExclusive: Date
  ): Promise<Transaction[]> {
    return repo.findByDateRange(accountId, startInclusive, endExclusive);
  }

  async getSpendingByCategory(accountId: string): Promise<Record<string, number>> {
    const result = await repo.findByAccountId(accountId, 1, 10000);
    const spending: Record<string, number> = {};
    for (const txn of result.data) {
      if (txn.type === 'debit') {
        spending[txn.category] = (spending[txn.category] || 0) + txn.amount;
      }
    }
    return spending;
  }
}
