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

    it('should end on the 31st for a 31-day month (January)', async () => {
      const report = await service.generateMonthlyReport('ACC-12345678', 2025, 1);
      expect(report.startDate).toBe('2025-01-01');
      expect(report.endDate).toBe('2025-01-31');
    });

    it('should end on the 28th for February in a non-leap year', async () => {
      const report = await service.generateMonthlyReport('ACC-12345678', 2025, 2);
      expect(report.startDate).toBe('2025-02-01');
      expect(report.endDate).toBe('2025-02-28');
    });

    it('should end on the 29th for February in a leap year', async () => {
      const report = await service.generateMonthlyReport('ACC-12345678', 2024, 2);
      expect(report.startDate).toBe('2024-02-01');
      expect(report.endDate).toBe('2024-02-29');
    });

    it('should end on the 30th for a 30-day month (April)', async () => {
      const report = await service.generateMonthlyReport('ACC-12345678', 2025, 4);
      expect(report.startDate).toBe('2025-04-01');
      expect(report.endDate).toBe('2025-04-30');
    });
  });
});
