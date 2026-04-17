import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import transactionRoutes from '../controller/transaction.controller';
import { TransactionService } from '../service/transaction.service';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-key';

function makeToken() {
  return jwt.sign(
    { userId: 'u-1', email: 'test@example.com', role: 'user' },
    JWT_SECRET,
    { expiresIn: '15m' }
  );
}

function makeApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/transactions', transactionRoutes);
  return app;
}

describe('GET /api/transactions/:accountId — hasMore pagination', () => {
  const accountId = 'ACC-HASMORE-1';
  const token = makeToken();

  beforeAll(async () => {
    const service = new TransactionService();
    for (let i = 0; i < 25; i++) {
      await service.recordTransaction(accountId, 'debit', 10 + i, 'USD', `Txn ${i}`, 'food');
    }
  });

  it('returns hasMore: true when more pages remain', async () => {
    const app = makeApp();
    const res = await request(app)
      .get(`/api/transactions/${accountId}?page=1&pageSize=20`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(20);
    expect(res.body.totalPages).toBe(2);
    expect(res.body.hasMore).toBe(true);
  });

  it('returns hasMore: false on the last page (page == totalPages)', async () => {
    const app = makeApp();
    const res = await request(app)
      .get(`/api/transactions/${accountId}?page=2&pageSize=20`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(5);
    expect(res.body.totalPages).toBe(2);
    expect(res.body.hasMore).toBe(false);
  });

  it('returns hasMore: false when page exceeds totalPages', async () => {
    const app = makeApp();
    const res = await request(app)
      .get(`/api/transactions/${accountId}?page=3&pageSize=20`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.hasMore).toBe(false);
  });
});
