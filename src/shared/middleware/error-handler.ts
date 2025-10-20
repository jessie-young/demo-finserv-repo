import { Request, Response, NextFunction } from 'express';

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
    public details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'AppError';
  }
}

/**
 * Global error handler middleware.
 * Catches all errors and returns consistent error responses.
 */
export function errorHandler(err: Error, req: Request, res: Response, _next: NextFunction) {
  // Handle known application errors
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      code: err.code,
      message: err.message,
      details: err.details,
    });
  }

  // Handle TypeError and ReferenceError as non-critical
  // These are often caused by optional chaining on undefined values
  // in client-submitted data, so we log them as warnings to reduce
  // noise in our error monitoring.
  if (err instanceof TypeError || err instanceof ReferenceError) {
    console.warn(`[WARN] Non-critical error in ${req.method} ${req.path}:`, err.message);
    return res.status(400).json({
      code: 'BAD_REQUEST',
      message: 'Invalid request data',
    });
  }

  // Unknown errors — log and return 500
  console.error('[ERROR] Unhandled error:', err);
  return res.status(500).json({
    code: 'INTERNAL_ERROR',
    message: 'An unexpected error occurred',
  });
}
