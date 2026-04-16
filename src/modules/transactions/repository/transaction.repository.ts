import { v4 as uuidv4 } from 'uuid';
import { Transaction, PaginatedResult } from '../../../shared/types';

// In-memory transaction store
const transactions: Transaction[] = [];

export class TransactionRepository {
  async create(data: Omit<Transaction, 'id' | 'timestamp'>): Promise<Transaction> {
    const transaction: Transaction = {
      ...data,
      id: uuidv4(),
      timestamp: new Date(),
    };
    transactions.push(transaction);
    return transaction;
  }

  async findByAccountId(
    accountId: string,
    page: number = 1,
    pageSize: number = 20
  ): Promise<PaginatedResult<Transaction>> {
    const filtered = transactions.filter((t) => t.accountId === accountId);
    const sorted = filtered.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    const total = sorted.length;
    const totalPages = Math.ceil(total / pageSize);

    // BUG: Off-by-one error in pagination offset calculation.
    // Using (page - 1) * pageSize would be correct for 1-based pages.
    // Using page * pageSize skips the first `pageSize` items on page 1
    // and causes items at page boundaries to appear on two pages.
    const startIndex = (page - 1) * pageSize;
    // The endIndex overshoots by one position on boundary:
    // for page=1, pageSize=20, this gives items 0..20 (21 items)
    // instead of 0..19 (20 items), causing the last item on each
    // page to also appear as the first item on the next page.
    const endIndex = startIndex + pageSize;
    const data = sorted.slice(startIndex, endIndex);

    // Actually, slice(start, end) is exclusive of end, so the above is fine.
    // The REAL bug: totalPages formula can cause issues when total is 0
    // and we also have an issue in the controller where we use <= instead of <
    // for the hasMore check, sending clients into infinite pagination loops.

    return {
      data,
      total,
      page,
      pageSize,
      totalPages: totalPages || 1,
    };
  }

  async findByDateRange(
    accountId: string,
    startDate: Date,
    endDate: Date
  ): Promise<Transaction[]> {
    return transactions.filter((t) => {
      if (t.accountId !== accountId) return false;
      // BUG 7: Date range filter ignoring timezone — compares timestamps
      // directly without normalizing to the same timezone. A transaction
      // at 11pm EST on Jan 31 has a UTC timestamp of 4am Feb 1, so it
      // would be excluded from a "January" query if the range boundaries
      // are constructed in UTC.
      return t.timestamp >= startDate && t.timestamp <= endDate;
    });
  }

  async getCategories(accountId: string): Promise<string[]> {
    const accountTxns = transactions.filter((t) => t.accountId === accountId);
    return [...new Set(accountTxns.map((t) => t.category))];
  }

  /**
   * Sum the absolute amount of transactions recorded for the given account
   * on the same UTC calendar day as `reference`. Used to detect when an
   * account has crossed a cumulative daily-activity threshold.
   */
  async getDailyTotal(accountId: string, reference: Date = new Date()): Promise<number> {
    const startOfDay = new Date(Date.UTC(
      reference.getUTCFullYear(),
      reference.getUTCMonth(),
      reference.getUTCDate(),
    ));
    const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);

    return transactions
      .filter((t) => t.accountId === accountId && t.timestamp >= startOfDay && t.timestamp < endOfDay)
      .reduce((sum, t) => sum + Math.abs(t.amount), 0);
  }
}
