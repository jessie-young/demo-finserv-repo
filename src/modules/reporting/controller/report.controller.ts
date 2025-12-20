import { Router, Response } from 'express';
import { ReportService } from '../service/report.service';
import { AuthenticatedRequest, requireAuth } from '../../../shared/middleware';

const router = Router();
const reportService = new ReportService();

router.get('/export/:accountId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { accountId } = req.params;
    const startDate = new Date(req.query.start as string);
    const endDate = new Date(req.query.end as string);

    const csv = await reportService.generateCsvExport(accountId, startDate, endDate);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="transactions_${accountId}.csv"`);
    res.send(csv);
  } catch (error: any) {
    res.status(500).json({ code: 'EXPORT_FAILED', message: error.message });
  }
});

router.get('/monthly/:accountId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { accountId } = req.params;
    const year = parseInt(req.query.year as string);
    const month = parseInt(req.query.month as string);

    if (!year || !month || month < 1 || month > 12) {
      return res.status(400).json({ code: 'INVALID_PARAMS', message: 'Valid year and month (1-12) required' });
    }

    const report = await reportService.generateMonthlyReport(accountId, year, month);
    res.json(report);
  } catch (error: any) {
    res.status(500).json({ code: 'REPORT_FAILED', message: error.message });
  }
});

router.get('/annual/:accountId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { accountId } = req.params;
    const year = parseInt(req.query.year as string);

    if (!year) {
      return res.status(400).json({ code: 'INVALID_PARAMS', message: 'Year is required' });
    }

    const report = await reportService.generateAnnualReport(accountId, year);
    res.json(report);
  } catch (error: any) {
    res.status(500).json({ code: 'REPORT_FAILED', message: error.message });
  }
});

export default router;
