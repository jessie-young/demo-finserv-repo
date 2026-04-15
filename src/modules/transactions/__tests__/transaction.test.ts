import { TransactionService } from '../service/transaction.service';

describe('TransactionService', () => {
  let service: TransactionService;

  beforeEach(() => {
    service = new TransactionService();
  });

  describe('recordTransaction', () => {
    it('should create a new transaction', async () => {
      const txn = await service.recordTransaction(
        'ACC-12345678',
        'credit',
        100,
        'USD',
        'Test deposit',
        'income'
      );
      expect(txn.amount).toBe(100);
      expect(txn.type).toBe('credit');
    });
  });

  describe('getTransactionHistory', () => {
    it('should return paginated results', async () => {
      // Create some transactions
      for (let i = 0; i < 5; i++) {
        await service.recordTransaction('ACC-PAGINATE-TEST', 'debit', 10 + i, 'USD', `Txn ${i}`, 'food');
      }

      const result = await service.getTransactionHistory('ACC-PAGINATE-TEST', 1, 3);
      expect(result.data.length).toBeLessThanOrEqual(3);
      expect(result.total).toBe(5);
    });
  });

  describe('hasMore pagination (regression #2)', () => {
    // Use unique account IDs per test to isolate from the shared in-memory store
    function hasMore(page: number, totalPages: number): boolean {
      return page < totalPages;
    }

    async function seedTransactions(accountId: string, count: number): Promise<void> {
      for (let i = 0; i < count; i++) {
        await service.recordTransaction(accountId, 'debit', 100 * (i + 1), 'USD', `Txn ${i}`, 'food');
      }
    }

    it('should return hasMore=true on first page when more pages exist', async () => {
      const accountId = 'ACC-HASMORE-1';
      await seedTransactions(accountId, 5);
      const result = await service.getTransactionHistory(accountId, 1, 3);
      expect(result.data).toHaveLength(3);
      expect(result.totalPages).toBe(2);
      expect(hasMore(1, result.totalPages)).toBe(true);
    });

    it('should return hasMore=false on the last page', async () => {
      const accountId = 'ACC-HASMORE-2';
      await seedTransactions(accountId, 5);
      const result = await service.getTransactionHistory(accountId, 2, 3);
      expect(result.data).toHaveLength(2);
      expect(result.totalPages).toBe(2);
      expect(hasMore(2, result.totalPages)).toBe(false);
    });

    it('should return hasMore=false when all results fit on one page', async () => {
      const accountId = 'ACC-HASMORE-3';
      await seedTransactions(accountId, 5);
      const result = await service.getTransactionHistory(accountId, 1, 10);
      expect(result.data).toHaveLength(5);
      expect(result.totalPages).toBe(1);
      expect(hasMore(1, result.totalPages)).toBe(false);
    });

    it('should return hasMore=false when page exceeds totalPages', async () => {
      const accountId = 'ACC-HASMORE-4';
      await seedTransactions(accountId, 5);
      const result = await service.getTransactionHistory(accountId, 5, 3);
      expect(result.data).toHaveLength(0);
      expect(hasMore(5, result.totalPages)).toBe(false);
    });
  });
});
