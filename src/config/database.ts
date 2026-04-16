/**
 * Database configuration.
 *
 * Validates required database environment variables at startup so that
 * missing configuration fails fast with a clear, actionable error message
 * instead of causing an unhandled crash deep inside the driver.
 */

const REQUIRED_ENV_VARS = ['DATABASE_URL'] as const;

export class DatabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseConfigError';
  }
}

export interface DatabaseConfig {
  url: string;
}

/**
 * Validates that all required database environment variables are set and
 * returns the resolved configuration. Throws a DatabaseConfigError with a
 * descriptive message if any required variable is missing or empty.
 */
export function loadDatabaseConfig(env: NodeJS.ProcessEnv = process.env): DatabaseConfig {
  for (const name of REQUIRED_ENV_VARS) {
    const value = env[name];
    if (value === undefined || value.trim() === '') {
      throw new DatabaseConfigError(
        `Missing required environment variable: ${name}`
      );
    }
  }

  return {
    url: env.DATABASE_URL as string,
  };
}
