import express from 'express';
import request from 'supertest';

jest.mock('../../../shared/middleware', () => {
  const actual = jest.requireActual('../../../shared/middleware');
  return {
    ...actual,
    requireAuth: (_req: any, _res: any, next: any) => next(),
  };
});

import transactionRouter from '../controller/transaction.controller';
import { TransactionService } from '../service/transaction.service';

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/transactions', transactionRouter);
  return app;
}

describe('GET /transactions/:accountId — pagination hasMore', () => {
  const accountId = `ACC-${Date.now()}`;
  const service = new TransactionService();

  beforeAll(async () => {
    for (let i = 0; i < 25; i++) {
      await service.recordTransaction(accountId, 'debit', 1 + i, 'USD', `Txn ${i}`, 'food');
    }
  });

  it('returns hasMore: true on page 1 when more pages remain', async () => {
    const app = buildApp();
    const res = await request(app).get(`/transactions/${accountId}?page=1&pageSize=20`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(20);
    expect(res.body.totalPages).toBe(2);
    expect(res.body.hasMore).toBe(true);
  });

  it('returns hasMore: false on the last page (page == totalPages)', async () => {
    const app = buildApp();
    const res = await request(app).get(`/transactions/${accountId}?page=2&pageSize=20`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(5);
    expect(res.body.totalPages).toBe(2);
    expect(res.body.hasMore).toBe(false);
  });

  it('returns hasMore: false when requesting a page past the end', async () => {
    const app = buildApp();
    const res = await request(app).get(`/transactions/${accountId}?page=3&pageSize=20`);
    expect(res.status).toBe(200);
    expect(res.body.hasMore).toBe(false);
  });
});
