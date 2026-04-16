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

  describe('searchTransactions', () => {
    it('should handle special characters in search query without errors', async () => {
      await service.recordTransaction('ACC-SEARCH-01', 'debit', 50, 'USD', '100% discount applied', 'promo');
      await service.recordTransaction('ACC-SEARCH-01', 'credit', 200, 'USD', 'Wire transfer', 'income');

      // Search with special character % should not throw
      const result = await service.searchTransactions('ACC-SEARCH-01', '100%', 1, 20);
      expect(result.total).toBeGreaterThanOrEqual(0);
    });

    it('should treat _ as a literal character, not a wildcard', async () => {
      await service.recordTransaction('ACC-SEARCH-02', 'debit', 30, 'USD', 'fee_override applied', 'fees');
      await service.recordTransaction('ACC-SEARCH-02', 'debit', 20, 'USD', 'regular fee', 'fees');

      const result = await service.searchTransactions('ACC-SEARCH-02', 'fee_override', 1, 20);
      // Should only match the literal underscore, not use _ as a wildcard
      expect(result.data.every((t) => t.description.includes('fee_override'))).toBe(true);
    });
  });

  describe('getTransactionHistory', () => {
    it('should return paginated results', async () => {
      // Create some transactions
      for (let i = 0; i < 5; i++) {
        await service.recordTransaction('ACC-12345678', 'debit', 10 + i, 'USD', `Txn ${i}`, 'food');
      }

      const result = await service.getTransactionHistory('ACC-12345678', 1, 3);
      expect(result.data.length).toBeLessThanOrEqual(3);
      expect(result.total).toBe(5);
    });
  });
});
