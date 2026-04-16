import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * Regression guard for issue #30 — the reporting controller and README
 * must document every reporting endpoint. These tests fail fast if a
 * future change removes the OpenAPI annotations or README examples,
 * so partners always have up-to-date integration docs.
 */
describe('reporting API documentation', () => {
  const controllerSource = readFileSync(
    join(__dirname, '..', 'controller', 'report.controller.ts'),
    'utf8'
  );
  const readmeSource = readFileSync(
    join(__dirname, '..', '..', '..', '..', 'README.md'),
    'utf8'
  );

  const endpoints = [
    { method: 'get', path: '/export/:accountId', openapiPath: '/api/reports/export/{accountId}' },
    { method: 'get', path: '/monthly/:accountId', openapiPath: '/api/reports/monthly/{accountId}' },
    { method: 'get', path: '/annual/:accountId', openapiPath: '/api/reports/annual/{accountId}' },
  ];

  describe.each(endpoints)('$method $path', ({ path, openapiPath }) => {
    it('has an @openapi JSDoc block above the handler', () => {
      // The JSDoc block must mention @openapi, the full API path, and the route handler
      // must appear after the doc block (i.e. the doc is attached to the route, not floating).
      expect(controllerSource).toMatch(/@openapi/);
      expect(controllerSource).toContain(openapiPath);
      const handlerIndex = controllerSource.indexOf(`'${path}'`);
      const docIndex = controllerSource.indexOf(openapiPath);
      expect(handlerIndex).toBeGreaterThan(-1);
      expect(docIndex).toBeGreaterThan(-1);
      expect(docIndex).toBeLessThan(handlerIndex);
    });

    it('declares request parameters, responses, and security', () => {
      const section = controllerSource.slice(
        controllerSource.indexOf(openapiPath),
        controllerSource.indexOf(`'${path}'`)
      );
      expect(section).toMatch(/parameters:/);
      expect(section).toMatch(/responses:/);
      expect(section).toMatch(/200:/);
      expect(section).toMatch(/bearerAuth/);
    });
  });

  it('README Reporting section documents each endpoint with a curl example', () => {
    const reportingSection = readmeSource.slice(readmeSource.indexOf('### Reporting'));
    expect(reportingSection).toContain('/api/reports/export/:accountId');
    expect(reportingSection).toContain('/api/reports/monthly/:accountId');
    expect(reportingSection).toContain('/api/reports/annual/:accountId');
    // At least one curl example per documented endpoint
    const curlMatches = reportingSection.match(/curl -H "Authorization: Bearer/g) ?? [];
    expect(curlMatches.length).toBeGreaterThanOrEqual(3);
    // Example response payloads are present
    expect(reportingSection).toContain('"period": "2025-01"');
    expect(reportingSection).toContain('Date,Type,Amount,Currency,Description,Category');
  });
});
