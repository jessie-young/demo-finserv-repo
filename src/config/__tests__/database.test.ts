import { DatabaseConfigError, loadDatabaseConfig } from '../database';

describe('loadDatabaseConfig', () => {
  it('returns the resolved config when DATABASE_URL is set', () => {
    const env = { DATABASE_URL: 'postgresql://localhost:5432/finserv' };
    const config = loadDatabaseConfig(env);
    expect(config.url).toBe('postgresql://localhost:5432/finserv');
  });

  it('throws a DatabaseConfigError when DATABASE_URL is missing', () => {
    const env = {};
    expect(() => loadDatabaseConfig(env)).toThrow(DatabaseConfigError);
    expect(() => loadDatabaseConfig(env)).toThrow(
      'Missing required environment variable: DATABASE_URL'
    );
  });

  it('throws a DatabaseConfigError when DATABASE_URL is an empty string', () => {
    const env = { DATABASE_URL: '' };
    expect(() => loadDatabaseConfig(env)).toThrow(DatabaseConfigError);
    expect(() => loadDatabaseConfig(env)).toThrow(
      'Missing required environment variable: DATABASE_URL'
    );
  });

  it('throws a DatabaseConfigError when DATABASE_URL is whitespace only', () => {
    const env = { DATABASE_URL: '   ' };
    expect(() => loadDatabaseConfig(env)).toThrow(DatabaseConfigError);
    expect(() => loadDatabaseConfig(env)).toThrow(
      'Missing required environment variable: DATABASE_URL'
    );
  });
});
