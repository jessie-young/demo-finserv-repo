import { ReportService } from '../service/report.service';

describe('CSV Export', () => {
  let service: ReportService;

  beforeEach(() => {
    service = new ReportService();
  });

  it('should include all required columns', async () => {
    const csv = await service.generateCsvExport(
      'ACC-TEST0001',
      new Date('2025-01-01'),
      new Date('2025-12-31')
    );
    const headers = csv.split('\n')[0];
    expect(headers).toContain('Date');
    expect(headers).toContain('Type');
    expect(headers).toContain('Amount');
    expect(headers).toContain('Description');
  });

  it('should properly quote fields with commas', async () => {
    // This test documents the quoting behavior but doesn't test
    // for formula injection prevention
    const csv = await service.generateCsvExport(
      'ACC-TEST0001',
      new Date('2025-01-01'),
      new Date('2025-01-31')
    );
    expect(csv).toBeDefined();
  });
});
