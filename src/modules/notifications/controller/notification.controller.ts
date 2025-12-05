import { Router, Request, Response } from 'express';
import { NotificationService } from '../service/notification.service';
import { requireAuth, requireRole, AuthenticatedRequest } from '../../../shared/middleware';

const router = Router();
const notificationService = new NotificationService();

router.get('/templates', requireAuth, requireRole('admin'), (req: Request, res: Response) => {
  const templates = notificationService.listTemplates();
  res.json(templates);
});

router.post('/send', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { to, templateId, variables } = req.body;
    const result = await notificationService.sendEmail(to, templateId, variables);
    res.json(result);
  } catch (error: any) {
    res.status(400).json({ code: 'SEND_FAILED', message: error.message });
  }
});

router.post('/preview', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { templateId, variables } = req.body;
    const rendered = notificationService.renderTemplate(templateId, variables);
    res.json(rendered);
  } catch (error: any) {
    res.status(400).json({ code: 'PREVIEW_FAILED', message: error.message });
  }
});

export default router;
