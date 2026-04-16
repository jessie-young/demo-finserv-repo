import express, { Request, Response, NextFunction } from 'express';
import request from 'supertest';
import {
  rateLimiter,
  resetRateLimiter,
  CLIENT_TIERS,
  TIER_LIMITS,
} from '../rate-limiter';

function buildApp(middleware: ReturnType<typeof rateLimiter>) {
  const app = express();
  app.use(middleware);
  app.get('/ping', (_req, res) => res.json({ ok: true }));
  return app;
}

describe('rateLimiter middleware', () => {
  beforeEach(() => {
    resetRateLimiter();
    CLIENT_TIERS.clear();
  });

  describe('per-client isolation (issue #103)', () => {
    it('does not let one client exhaust the limit for another', async () => {
      const app = buildApp(rateLimiter(3, 60_000));

      // Client A uses up its entire allowance.
      for (let i = 0; i < 3; i++) {
        const res = await request(app).get('/ping').set('X-API-Key', 'client-a');
        expect(res.status).toBe(200);
      }

      // Client A's next request is blocked...
      const blocked = await request(app).get('/ping').set('X-API-Key', 'client-a');
      expect(blocked.status).toBe(429);

      // ...but Client B is unaffected by Client A's traffic.
      const clientB = await request(app).get('/ping').set('X-API-Key', 'client-b');
      expect(clientB.status).toBe(200);
    });

    it('keys by authenticated user id when no API key is present', async () => {
      const app = express();
      // Simulate auth middleware populating req.user.
      app.use((req: Request & { user?: { userId: string } }, _res: Response, next: NextFunction) => {
        const header = req.header('x-test-user');
        if (header) req.user = { userId: header };
        next();
      });
      app.use(rateLimiter(2, 60_000));
      app.get('/ping', (_req, res) => res.json({ ok: true }));

      await request(app).get('/ping').set('X-Test-User', 'alice');
      await request(app).get('/ping').set('X-Test-User', 'alice');
      const alice3 = await request(app).get('/ping').set('X-Test-User', 'alice');
      expect(alice3.status).toBe(429);

      const bob = await request(app).get('/ping').set('X-Test-User', 'bob');
      expect(bob.status).toBe(200);
    });

    it('falls back to IP when no client identifier is available', async () => {
      const app = buildApp(rateLimiter(1, 60_000));

      const first = await request(app).get('/ping');
      expect(first.status).toBe(200);
      const second = await request(app).get('/ping');
      expect(second.status).toBe(429);
    });
  });

  describe('429 response headers', () => {
    it('sets Retry-After and X-RateLimit-* headers when limit is exceeded', async () => {
      const app = buildApp(rateLimiter(1, 60_000));

      await request(app).get('/ping').set('X-API-Key', 'c1');
      const res = await request(app).get('/ping').set('X-API-Key', 'c1');

      expect(res.status).toBe(429);
      expect(res.body.code).toBe('RATE_LIMITED');
      expect(res.body.retryAfter).toBeGreaterThan(0);

      const retryAfter = Number(res.headers['retry-after']);
      expect(retryAfter).toBeGreaterThan(0);
      expect(retryAfter).toBeLessThanOrEqual(60);

      expect(res.headers['x-ratelimit-limit']).toBe('1');
      expect(res.headers['x-ratelimit-remaining']).toBe('0');
      expect(res.headers['x-ratelimit-reset']).toBeDefined();
    });

    it('exposes remaining budget on successful responses', async () => {
      const app = buildApp(rateLimiter(3, 60_000));

      const r1 = await request(app).get('/ping').set('X-API-Key', 'c1');
      expect(r1.headers['x-ratelimit-limit']).toBe('3');
      expect(r1.headers['x-ratelimit-remaining']).toBe('2');

      const r2 = await request(app).get('/ping').set('X-API-Key', 'c1');
      expect(r2.headers['x-ratelimit-remaining']).toBe('1');
    });
  });

  describe('sliding window', () => {
    it('releases capacity as old requests age out of the window', async () => {
      jest.useFakeTimers({ doNotFake: ['setImmediate'] });
      try {
        const t0 = new Date('2024-01-01T00:00:00Z').getTime();
        jest.setSystemTime(t0);

        const app = buildApp(rateLimiter(2, 1000));

        const a = await request(app).get('/ping').set('X-API-Key', 'c1');
        const b = await request(app).get('/ping').set('X-API-Key', 'c1');
        const c = await request(app).get('/ping').set('X-API-Key', 'c1');
        expect(a.status).toBe(200);
        expect(b.status).toBe(200);
        expect(c.status).toBe(429);

        // Advance past the window so the earlier requests are no longer counted.
        jest.setSystemTime(t0 + 1500);

        const d = await request(app).get('/ping').set('X-API-Key', 'c1');
        expect(d.status).toBe(200);
      } finally {
        jest.useRealTimers();
      }
    });
  });

  describe('tiered limits', () => {
    it('applies the higher tier limit for premium clients', async () => {
      // Free tier limit is small; premium is much larger. A premium client
      // should be allowed far more requests than a free tier limit would be.
      CLIENT_TIERS.set('apikey:premium-client', 'premium');
      CLIENT_TIERS.set('apikey:free-client', 'free');

      const app = buildApp(rateLimiter());

      // Send more requests than the free tier limit but fewer than premium.
      const attempts = TIER_LIMITS.free.maxRequests + 5;
      let premiumBlocked = 0;
      for (let i = 0; i < attempts; i++) {
        const res = await request(app).get('/ping').set('X-API-Key', 'premium-client');
        if (res.status === 429) premiumBlocked++;
      }
      expect(premiumBlocked).toBe(0);
    });

    it('blocks free-tier clients at the free tier limit', async () => {
      CLIENT_TIERS.set('apikey:free-client', 'free');
      const app = buildApp(rateLimiter());

      let lastStatus = 200;
      for (let i = 0; i < TIER_LIMITS.free.maxRequests; i++) {
        const res = await request(app).get('/ping').set('X-API-Key', 'free-client');
        lastStatus = res.status;
      }
      expect(lastStatus).toBe(200);

      const blocked = await request(app).get('/ping').set('X-API-Key', 'free-client');
      expect(blocked.status).toBe(429);
    });
  });

  describe('options object API', () => {
    it('supports a custom getClientId extractor', async () => {
      const app = buildApp(
        rateLimiter({
          maxRequests: 1,
          windowMs: 60_000,
          getClientId: (req) => `tenant:${req.header('x-tenant') || 'unknown'}`,
        })
      );

      const a1 = await request(app).get('/ping').set('X-Tenant', 'acme');
      const a2 = await request(app).get('/ping').set('X-Tenant', 'acme');
      const b1 = await request(app).get('/ping').set('X-Tenant', 'globex');

      expect(a1.status).toBe(200);
      expect(a2.status).toBe(429);
      expect(b1.status).toBe(200);
    });
  });
});
