import { ReportService } from '../service/report.service';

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
  });
});
