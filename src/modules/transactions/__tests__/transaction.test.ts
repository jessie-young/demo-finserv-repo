import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { TransactionService } from '../service/transaction.service';
import transactionRoutes from '../controller/transaction.controller';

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
        await service.recordTransaction('ACC-12345678', 'debit', 10 + i, 'USD', `Txn ${i}`, 'food');
      }

      const result = await service.getTransactionHistory('ACC-12345678', 1, 3);
      expect(result.data.length).toBeLessThanOrEqual(3);
      expect(result.total).toBe(5);
    });
  });
});

describe('GET /transactions/:accountId (pagination hasMore)', () => {
  const app = express();
  app.use(express.json());
  app.use('/transactions', transactionRoutes);

  const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-key';
  const token = jwt.sign(
    { userId: 'u1', email: 'test@example.com', role: 'user' },
    JWT_SECRET,
    { expiresIn: '15m' }
  );
  const authHeader = { Authorization: `Bearer ${token}` };

  const accountId = 'ACC-HASMORE-1';
  const service = new TransactionService();

  beforeAll(async () => {
    // 25 transactions → with pageSize=20 there are 2 pages total
    for (let i = 0; i < 25; i++) {
      await service.recordTransaction(accountId, 'debit', 1 + i, 'USD', `Txn ${i}`, 'food');
    }
  });

  it('returns hasMore: true on page 1 when more pages exist', async () => {
    const res = await request(app)
      .get(`/transactions/${accountId}?page=1&pageSize=20`)
      .set(authHeader)
      .expect(200);

    expect(res.body.total).toBe(25);
    expect(res.body.totalPages).toBe(2);
    expect(res.body.data.length).toBe(20);
    expect(res.body.hasMore).toBe(true);
  });

  it('returns hasMore: false on the last page (page === totalPages)', async () => {
    const res = await request(app)
      .get(`/transactions/${accountId}?page=2&pageSize=20`)
      .set(authHeader)
      .expect(200);

    expect(res.body.total).toBe(25);
    expect(res.body.totalPages).toBe(2);
    expect(res.body.data.length).toBe(5);
    expect(res.body.hasMore).toBe(false);
  });

  it('returns hasMore: false when total is an exact multiple of pageSize on the last page', async () => {
    const exactAccount = 'ACC-HASMORE-2';
    for (let i = 0; i < 20; i++) {
      await service.recordTransaction(exactAccount, 'debit', 1 + i, 'USD', `Txn ${i}`, 'food');
    }

    const res = await request(app)
      .get(`/transactions/${exactAccount}?page=1&pageSize=20`)
      .set(authHeader)
      .expect(200);

    expect(res.body.total).toBe(20);
    expect(res.body.totalPages).toBe(1);
    expect(res.body.hasMore).toBe(false);
  });
});
