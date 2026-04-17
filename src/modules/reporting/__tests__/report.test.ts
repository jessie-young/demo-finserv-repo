import { ReportService } from '../service/report.service';
import { TransactionRepository } from '../../transactions/repository/transaction.repository';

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

    it('should include transactions on the 28th-31st of the month', async () => {
      // Regression test for issue #282: monthly report previously
      // hardcoded the end of the range to day 27, silently dropping
      // end-of-month (e.g. payroll) transactions.
      const repo = new TransactionRepository();
      const accountId = 'ACC-EOM00001';

      const lateJanDays = [28, 29, 30, 31];
      for (const day of lateJanDays) {
        const txn = await repo.create({
          accountId,
          type: 'credit',
          amount: 1000,
          currency: 'USD',
          description: `Payroll ${day}`,
          category: 'payroll',
        });
        // Override the auto-generated timestamp so we can target
        // specific end-of-month dates deterministically.
        txn.timestamp = new Date(2025, 0, day, 12, 0, 0);
      }

      const report = await service.generateMonthlyReport(accountId, 2025, 1);

      expect(report.transactionCount).toBe(lateJanDays.length);
      expect(report.totalCredits).toBe(lateJanDays.length * 1000);
    });

    it('should cover the full last day of months with 30 or 31 days', async () => {
      const repo = new TransactionRepository();
      const accountId = 'ACC-EOM00002';

      // Transaction at the very end of March 31 (31-day month)
      const marchTxn = await repo.create({
        accountId,
        type: 'debit',
        amount: 250,
        currency: 'USD',
        description: 'End of March',
        category: 'utilities',
      });
      marchTxn.timestamp = new Date(2025, 2, 31, 23, 30, 0);

      // Transaction on April 30 (30-day month)
      const aprilTxn = await repo.create({
        accountId,
        type: 'debit',
        amount: 500,
        currency: 'USD',
        description: 'End of April',
        category: 'rent',
      });
      aprilTxn.timestamp = new Date(2025, 3, 30, 18, 0, 0);

      const marchReport = await service.generateMonthlyReport(accountId, 2025, 3);
      const aprilReport = await service.generateMonthlyReport(accountId, 2025, 4);

      expect(marchReport.transactionCount).toBe(1);
      expect(marchReport.totalDebits).toBe(250);

      expect(aprilReport.transactionCount).toBe(1);
      expect(aprilReport.totalDebits).toBe(500);
    });

    it('should include February 29 in a leap year', async () => {
      const repo = new TransactionRepository();
      const accountId = 'ACC-EOM00003';

      const leapTxn = await repo.create({
        accountId,
        type: 'credit',
        amount: 750,
        currency: 'USD',
        description: 'Leap day',
        category: 'refund',
      });
      leapTxn.timestamp = new Date(2024, 1, 29, 10, 0, 0);

      const report = await service.generateMonthlyReport(accountId, 2024, 2);

      expect(report.transactionCount).toBe(1);
      expect(report.totalCredits).toBe(750);
    });
  });
});
