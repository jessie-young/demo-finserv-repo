import { Request, Response, NextFunction } from 'express';

/**
 * Rate limiter with a per-client sliding window.
 *
 * Clients are identified (in priority order) by:
 *   1. An explicit `getClientId(req)` function, if provided
 *   2. The `X-API-Key` request header
 *   3. The authenticated user id (`req.user.userId`) if auth middleware
 *      populated it earlier in the chain
 *   4. The request IP as a last resort
 *
 * Each client gets its own sliding-window counter so an aggressive
 * client cannot exhaust the limit for everyone else (see issue #103).
 *
 * Callers may optionally map a client to a named tier (e.g. `free`,
 * `premium`) via `getTier(req)` or `CLIENT_TIERS`, and the tier's
 * limits will be used instead of the defaults passed to `rateLimiter`.
 *
 * On 429 responses the middleware sets `Retry-After` (seconds) plus
 * the standard `X-RateLimit-*` headers.
 */

const DEFAULT_WINDOW_MS = 60 * 1000; // 1 minute
const DEFAULT_MAX_REQUESTS = 100;

export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
}

export type RateLimitTier = 'free' | 'basic' | 'premium' | 'enterprise';

/**
 * Default limits for each tier. Values are intentionally conservative;
 * adjust as product/billing requirements evolve.
 */
export const TIER_LIMITS: Record<RateLimitTier, RateLimitConfig> = {
  free: { maxRequests: 60, windowMs: 60 * 1000 },
  basic: { maxRequests: 300, windowMs: 60 * 1000 },
  premium: { maxRequests: 1000, windowMs: 60 * 1000 },
  enterprise: { maxRequests: 10000, windowMs: 60 * 1000 },
};

/**
 * Optional static mapping from a client identifier (e.g. API key) to a
 * tier. Populated at boot from client configuration; exported so tests
 * and admin tooling can seed it.
 */
export const CLIENT_TIERS: Map<string, RateLimitTier> = new Map();

export interface RateLimiterOptions {
  /** Fallback limit when no tier resolves. Defaults to 100. */
  maxRequests?: number;
  /** Fallback window in ms when no tier resolves. Defaults to 60s. */
  windowMs?: number;
  /** Custom extractor for the client identifier. */
  getClientId?: (req: Request) => string;
  /** Custom extractor for the tier associated with a request. */
  getTier?: (req: Request, clientId: string) => RateLimitTier | undefined;
}

interface AuthenticatedLike {
  user?: { userId?: string };
}

// Module-level state: map of client id -> timestamps of recent requests.
// Using a sliding window (list of timestamps) rather than a fixed-window
// counter so bursts at window boundaries can't double the effective limit.
const clientRequests: Map<string, number[]> = new Map();

function defaultGetClientId(req: Request): string {
  const apiKeyHeader = req.headers['x-api-key'];
  const apiKey = Array.isArray(apiKeyHeader) ? apiKeyHeader[0] : apiKeyHeader;
  if (apiKey) {
    return `apikey:${apiKey}`;
  }

  const authed = req as Request & AuthenticatedLike;
  if (authed.user?.userId) {
    return `user:${authed.user.userId}`;
  }

  return `ip:${req.ip || 'unknown'}`;
}

function defaultGetTier(_req: Request, clientId: string): RateLimitTier | undefined {
  return CLIENT_TIERS.get(clientId);
}

export function rateLimiter(
  maxRequestsOrOptions: number | RateLimiterOptions = DEFAULT_MAX_REQUESTS,
  windowMs: number = DEFAULT_WINDOW_MS
) {
  const options: Required<Pick<RateLimiterOptions, 'maxRequests' | 'windowMs'>> &
    Pick<RateLimiterOptions, 'getClientId' | 'getTier'> =
    typeof maxRequestsOrOptions === 'number'
      ? { maxRequests: maxRequestsOrOptions, windowMs }
      : {
          maxRequests: maxRequestsOrOptions.maxRequests ?? DEFAULT_MAX_REQUESTS,
          windowMs: maxRequestsOrOptions.windowMs ?? DEFAULT_WINDOW_MS,
          getClientId: maxRequestsOrOptions.getClientId,
          getTier: maxRequestsOrOptions.getTier,
        };

  const getClientId = options.getClientId ?? defaultGetClientId;
  const getTier = options.getTier ?? defaultGetTier;

  return (req: Request, res: Response, next: NextFunction) => {
    const clientId = getClientId(req);
    const tier = getTier(req, clientId);
    const limits: RateLimitConfig = tier
      ? TIER_LIMITS[tier]
      : { maxRequests: options.maxRequests, windowMs: options.windowMs };

    const now = Date.now();
    const windowStart = now - limits.windowMs;

    const timestamps = clientRequests.get(clientId) ?? [];
    // Drop any timestamps that have fallen out of the sliding window.
    const recent: number[] = [];
    for (const ts of timestamps) {
      if (ts > windowStart) {
        recent.push(ts);
      }
    }

    if (recent.length >= limits.maxRequests) {
      const oldest = recent[0];
      const retryAfterMs = oldest + limits.windowMs - now;
      const retryAfterSec = Math.max(1, Math.ceil(retryAfterMs / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.setHeader('X-RateLimit-Limit', String(limits.maxRequests));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.setHeader('X-RateLimit-Reset', String(Math.ceil((oldest + limits.windowMs) / 1000)));
      // Persist the pruned window so we don't keep stale entries around.
      clientRequests.set(clientId, recent);
      return res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Too many requests, please try again later',
        retryAfter: retryAfterSec,
      });
    }

    recent.push(now);
    clientRequests.set(clientId, recent);

    res.setHeader('X-RateLimit-Limit', String(limits.maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, limits.maxRequests - recent.length)));

    next();
  };
}

/**
 * Reset all per-client state. Intended for tests; exported rather than
 * being test-only so integration tests in other modules can also use it.
 */
export function resetRateLimiter(): void {
  clientRequests.clear();
}
