import { Router, Response } from 'express';
import { ReportService } from '../service/report.service';
import { AuthenticatedRequest, requireAuth } from '../../../shared/middleware';

const router = Router();
const reportService = new ReportService();

/**
 * @openapi
 * /api/reports/export/{accountId}:
 *   get:
 *     tags: [Reporting]
 *     summary: Export transactions as CSV
 *     description: |
 *       Generates a CSV export of all transactions for the given account
 *       between `start` and `end` (inclusive of `start`, up to `end`).
 *       The response is streamed as `text/csv` with a `Content-Disposition`
 *       attachment header so browsers trigger a file download.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: accountId
 *         required: true
 *         schema: { type: string }
 *         description: Account identifier (e.g. `ACC-12345678`).
 *         example: ACC-12345678
 *       - in: query
 *         name: start
 *         required: true
 *         schema: { type: string, format: date }
 *         description: Inclusive start of the date range (ISO-8601).
 *         example: "2025-01-01"
 *       - in: query
 *         name: end
 *         required: true
 *         schema: { type: string, format: date }
 *         description: End of the date range (ISO-8601).
 *         example: "2025-01-31"
 *     responses:
 *       200:
 *         description: CSV payload with `Date,Type,Amount,Currency,Description,Category` header row.
 *         content:
 *           text/csv:
 *             schema: { type: string }
 *             example: |
 *               Date,Type,Amount,Currency,Description,Category
 *               "2025-01-02","credit","5000","USD","Payroll","income"
 *               "2025-01-05","debit","1200","USD","Rent","housing"
 *       401: { description: Missing or invalid authentication. }
 *       500:
 *         description: Export failed.
 *         content:
 *           application/json:
 *             example: { code: "EXPORT_FAILED", message: "Account not found" }
 *
 * Example:
 * ```
 * GET /api/reports/export/ACC-12345678?start=2025-01-01&end=2025-01-31
 * Authorization: Bearer <token>
 * ```
 */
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

/**
 * @openapi
 * /api/reports/monthly/{accountId}:
 *   get:
 *     tags: [Reporting]
 *     summary: Monthly transaction summary
 *     description: |
 *       Returns aggregated totals (credits, debits, net change) and a
 *       per-category debit breakdown for the given account and month.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: accountId
 *         required: true
 *         schema: { type: string }
 *         example: ACC-12345678
 *       - in: query
 *         name: year
 *         required: true
 *         schema: { type: integer, minimum: 1970 }
 *         example: 2025
 *       - in: query
 *         name: month
 *         required: true
 *         schema: { type: integer, minimum: 1, maximum: 12 }
 *         description: Calendar month, 1 (January) through 12 (December).
 *         example: 1
 *     responses:
 *       200:
 *         description: Monthly report payload.
 *         content:
 *           application/json:
 *             example:
 *               period: "2025-01"
 *               startDate: "2025-01-01"
 *               endDate: "2025-01-27"
 *               transactionCount: 42
 *               totalCredits: 500000
 *               totalDebits: 320000
 *               netChange: 180000
 *               formattedCredits: "$5,000.00"
 *               formattedDebits: "$3,200.00"
 *               categoryBreakdown: { housing: 120000, food: 80000, transit: 40000 }
 *       400:
 *         description: Missing or invalid `year`/`month`.
 *         content:
 *           application/json:
 *             example: { code: "INVALID_PARAMS", message: "Valid year and month (1-12) required" }
 *       401: { description: Missing or invalid authentication. }
 *       500:
 *         description: Report generation failed.
 *         content:
 *           application/json:
 *             example: { code: "REPORT_FAILED", message: "Account not found" }
 *
 * Example:
 * ```
 * GET /api/reports/monthly/ACC-12345678?year=2025&month=1
 * Authorization: Bearer <token>
 * ```
 */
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

/**
 * @openapi
 * /api/reports/annual/{accountId}:
 *   get:
 *     tags: [Reporting]
 *     summary: Annual transaction summary
 *     description: |
 *       Returns a 12-month rollup for the given account, with each month's
 *       aggregated totals plus year totals for credits, debits, and
 *       transaction count.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: accountId
 *         required: true
 *         schema: { type: string }
 *         example: ACC-12345678
 *       - in: query
 *         name: year
 *         required: true
 *         schema: { type: integer, minimum: 1970 }
 *         example: 2025
 *     responses:
 *       200:
 *         description: Annual report payload.
 *         content:
 *           application/json:
 *             example:
 *               year: 2025
 *               months: [ { period: "2025-01", totalCredits: 500000, totalDebits: 320000 } ]
 *               totals: { credits: 6000000, debits: 3800000, transactions: 512 }
 *       400:
 *         description: Missing `year`.
 *         content:
 *           application/json:
 *             example: { code: "INVALID_PARAMS", message: "Year is required" }
 *       401: { description: Missing or invalid authentication. }
 *       500:
 *         description: Report generation failed.
 *         content:
 *           application/json:
 *             example: { code: "REPORT_FAILED", message: "Account not found" }
 *
 * Example:
 * ```
 * GET /api/reports/annual/ACC-12345678?year=2025
 * Authorization: Bearer <token>
 * ```
 */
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
