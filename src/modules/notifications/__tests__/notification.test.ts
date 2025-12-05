import { NotificationService } from '../service/notification.service';

describe('NotificationService', () => {
  let service: NotificationService;

  beforeEach(() => {
    service = new NotificationService();
  });

  describe('renderTemplate', () => {
    it('should render welcome template', () => {
      const result = service.renderTemplate('welcome', {
        userName: 'John Doe',
        accountId: 'ACC-12345678',
      });
      expect(result.subject).toContain('John Doe');
      expect(result.html).toContain('ACC-12345678');
    });

    it('should throw for unknown template', () => {
      expect(() => service.renderTemplate('nonexistent', {})).toThrow("Template 'nonexistent' not found");
    });
  });

  describe('sendEmail', () => {
    it('should return a message ID', async () => {
      const result = await service.sendEmail('test@example.com', 'welcome', {
        userName: 'Test',
        accountId: 'ACC-00000000',
      });
      expect(result.messageId).toBeDefined();
    });
  });
});
