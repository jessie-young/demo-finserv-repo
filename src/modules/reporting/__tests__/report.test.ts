import { ReportService } from '../service/report.service';
import { TransactionService } from '../../transactions/service/transaction.service';

describe('ReportService', () => {
  let service: ReportService;

  beforeEach(() => {
    service = new ReportService();
  });

  describe('generateCsvExport', () => {
    it('should generate CSV with headers', async () => {
      const csv = await service.generateCsvExport(
        'ACC-12345678',
        new Date('2025-01-01'),
        new Date('2025-01-31')
      );
      expect(csv).toContain('Date,Type,Amount,Currency,Description,Category');
    });
  });

  describe('generateMonthlyReport', () => {
    it('should generate a monthly report', async () => {
      const report = await service.generateMonthlyReport('ACC-12345678', 2025, 1);
      expect(report.period).toBe('2025-01');
      expect(report).toHaveProperty('totalCredits');
      expect(report).toHaveProperty('totalDebits');
    });

    it('should include transactions on the 28th-31st of a 31-day month', async () => {
      const accountId = `ACC-MONTHEND-${Date.now()}`;
      const txnService = new TransactionService();

      const daysToSeed = [28, 29, 30, 31];
      for (const day of daysToSeed) {
        const txn = await txnService.recordTransaction(
          accountId,
          'debit',
          10000,
          'USD',
          `End-of-month payroll ${day}`,
          'payroll'
        );
        txn.timestamp = new Date(2025, 0, day, 12, 0, 0);
      }

      // Also seed one transaction in early February that must be excluded.
      const febTxn = await txnService.recordTransaction(
        accountId,
        'debit',
        99999,
        'USD',
        'February transaction',
        'payroll'
      );
      febTxn.timestamp = new Date(2025, 1, 1, 0, 0, 0);

      const report = await service.generateMonthlyReport(accountId, 2025, 1);

      expect(report.transactionCount).toBe(daysToSeed.length);
      expect(report.totalDebits).toBe(daysToSeed.length * 10000);
      expect(report.endDate).toBe('2025-01-31');
      expect(report.startDate).toBe('2025-01-01');
    });

    it('should use the correct last day for months with fewer than 31 days', async () => {
      // February 2025 has 28 days
      const febReport = await service.generateMonthlyReport('ACC-FEB-ONLY', 2025, 2);
      expect(febReport.startDate).toBe('2025-02-01');
      expect(febReport.endDate).toBe('2025-02-28');

      // April 2025 has 30 days
      const aprReport = await service.generateMonthlyReport('ACC-APR-ONLY', 2025, 4);
      expect(aprReport.endDate).toBe('2025-04-30');

      // February 2024 is a leap year (29 days)
      const leapReport = await service.generateMonthlyReport('ACC-LEAP-ONLY', 2024, 2);
      expect(leapReport.endDate).toBe('2024-02-29');
    });
  });
});
