import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { TransactionService } from '../service/transaction.service';
import transactionRouter from '../controller/transaction.controller';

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

describe('GET /:accountId (transaction history pagination)', () => {
  const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-key';
  const token = jwt.sign(
    { userId: 'u1', email: 'test@example.com', role: 'user' },
    JWT_SECRET,
    { expiresIn: '15m' }
  );

  const buildApp = () => {
    const app = express();
    app.use(express.json());
    app.use('/transactions', transactionRouter);
    return app;
  };

  const authHeader = { Authorization: `Bearer ${token}` };
  const service = new TransactionService();

  it('returns hasMore: false for an empty account on page=1', async () => {
    const app = buildApp();
    const res = await request(app)
      .get('/transactions/ACC-EMPTY-0001?page=1&pageSize=20')
      .set(authHeader);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(0);
    expect(res.body.hasMore).toBe(false);
  });

  it('returns hasMore: true on page 1 and hasMore: false on the last page (25 items, pageSize=20)', async () => {
    const accountId = 'ACC-PAGINATE-25';
    for (let i = 0; i < 25; i++) {
      await service.recordTransaction(accountId, 'debit', 1 + i, 'USD', `Txn ${i}`, 'food');
    }

    const app = buildApp();

    const page1 = await request(app)
      .get(`/transactions/${accountId}?page=1&pageSize=20`)
      .set(authHeader);
    expect(page1.status).toBe(200);
    expect(page1.body.data).toHaveLength(20);
    expect(page1.body.totalPages).toBe(2);
    expect(page1.body.hasMore).toBe(true);

    const page2 = await request(app)
      .get(`/transactions/${accountId}?page=2&pageSize=20`)
      .set(authHeader);
    expect(page2.status).toBe(200);
    expect(page2.body.data).toHaveLength(5);
    expect(page2.body.totalPages).toBe(2);
    expect(page2.body.hasMore).toBe(false);
  });
});
