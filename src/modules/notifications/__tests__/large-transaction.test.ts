import { NotificationService } from '../service/notification.service';

describe('NotificationService — large_transaction template', () => {
  let service: NotificationService;

  beforeEach(() => {
    service = new NotificationService();
  });

  it('renders the large_transaction template with all required variables', () => {
    const rendered = service.renderTemplate('large_transaction', {
      userName: 'Jane',
      alertReason: 'single',
      amount: '$12,345.00',
      fromAccount: 'ACC-AAA',
      toAccount: 'ACC-BBB',
      recipientName: 'Acme Corp',
      date: '2025-01-01T12:00:00Z',
      reference: 'PAY-ABCDEF',
    });

    expect(rendered.subject).toContain('$12,345.00');
    expect(rendered.subject).toContain('ACC-AAA');
    expect(rendered.html).toContain('Jane');
    expect(rendered.html).toContain('Acme Corp');
    expect(rendered.html).toContain('PAY-ABCDEF');
    expect(rendered.html).toContain('single');
  });

  it('exposes a sendLargeTransactionAlert helper that returns a message id', async () => {
    const result = await service.sendLargeTransactionAlert('customer@example.com', {
      userName: 'Jane',
      alertReason: 'single',
      amount: '$12,345.00',
      fromAccount: 'ACC-AAA',
      toAccount: 'ACC-BBB',
      recipientName: 'Acme Corp',
      date: '2025-01-01T12:00:00Z',
      reference: 'PAY-ABCDEF',
    });

    expect(result.messageId).toBeDefined();
  });

  it('delivers through an injected SMTP transporter', async () => {
    const sendMail = jest.fn().mockResolvedValue({ messageId: 'smtp-123' });
    const transport = { sendMail } as unknown as import('nodemailer').Transporter;
    const s = new NotificationService(transport);

    const result = await s.sendLargeTransactionAlert('customer@example.com', {
      userName: 'Jane',
      alertReason: 'daily-cumulative',
      amount: '$60,000.00',
      fromAccount: 'ACC-AAA',
      toAccount: 'ACC-BBB',
      recipientName: 'Acme Corp',
      date: '2025-01-01T12:00:00Z',
      reference: 'PAY-ABCDEF',
    });

    expect(sendMail).toHaveBeenCalledTimes(1);
    const call = sendMail.mock.calls[0][0];
    expect(call.to).toBe('customer@example.com');
    expect(call.subject).toContain('$60,000.00');
    expect(call.html).toContain('daily-cumulative');
    expect(result.messageId).toBe('smtp-123');
  });
});
