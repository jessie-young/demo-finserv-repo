import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { TransactionService } from '../service/transaction.service';
import transactionRoutes from '../controller/transaction.controller';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-key';

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/transactions', transactionRoutes);
  return app;
}

function authHeader() {
  const token = jwt.sign(
    { userId: 'user-1', email: 'user@example.com', role: 'user' },
    JWT_SECRET,
    { expiresIn: '15m' }
  );
  return `Bearer ${token}`;
}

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

describe('GET /api/transactions/:accountId — hasMore pagination', () => {
  const accountId = 'ACC-HASMORE1';
  const app = buildApp();
  const service = new TransactionService();

  beforeAll(async () => {
    // Seed 25 transactions so that pageSize=20 produces 2 pages.
    for (let i = 0; i < 25; i++) {
      await service.recordTransaction(accountId, 'debit', 10 + i, 'USD', `Txn ${i}`, 'food');
    }
  });

  it('returns hasMore: true on a non-last page', async () => {
    const res = await request(app)
      .get(`/api/transactions/${accountId}`)
      .query({ page: 1, pageSize: 20 })
      .set('Authorization', authHeader());

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(20);
    expect(res.body.totalPages).toBe(2);
    expect(res.body.hasMore).toBe(true);
  });

  it('returns hasMore: false on the last page (regression test for issue #251)', async () => {
    const res = await request(app)
      .get(`/api/transactions/${accountId}`)
      .query({ page: 2, pageSize: 20 })
      .set('Authorization', authHeader());

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(5);
    expect(res.body.page).toBe(2);
    expect(res.body.totalPages).toBe(2);
    expect(res.body.hasMore).toBe(false);
  });

  it('returns hasMore: false when the page exactly fills the last page', async () => {
    // 25 items, pageSize=5 => exactly 5 pages, last page is full.
    const res = await request(app)
      .get(`/api/transactions/${accountId}`)
      .query({ page: 5, pageSize: 5 })
      .set('Authorization', authHeader());

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(5);
    expect(res.body.totalPages).toBe(5);
    expect(res.body.hasMore).toBe(false);
  });
});
