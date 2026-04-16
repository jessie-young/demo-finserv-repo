import nodemailer, { Transporter } from 'nodemailer';
import { NotificationTemplate } from '../../../shared/types';

// Predefined email templates
const templates: Map<string, NotificationTemplate> = new Map([
  ['welcome', {
    id: 'welcome',
    name: 'Welcome Email',
    subject: 'Welcome to FinServ, {{userName}}!',
    body: `
      <html>
        <body>
          <h1>Welcome, {{userName}}!</h1>
          <p>Thank you for creating your account. Your account ID is <strong>{{accountId}}</strong>.</p>
          <p>If you have any questions, feel free to reach out to our support team.</p>
          <p>Best regards,<br>The FinServ Team</p>
        </body>
      </html>
    `,
    variables: ['userName', 'accountId'],
  }],
  ['payment_confirmation', {
    id: 'payment_confirmation',
    name: 'Payment Confirmation',
    subject: 'Payment of {{amount}} confirmed',
    body: `
      <html>
        <body>
          <h2>Payment Confirmed</h2>
          <p>Hi {{userName}},</p>
          <p>Your payment of <strong>{{amount}}</strong> to <strong>{{recipientName}}</strong> has been processed.</p>
          <p>Reference: {{reference}}</p>
          <p>Transaction details:</p>
          <ul>
            <li>From: {{fromAccount}}</li>
            <li>To: {{toAccount}}</li>
            <li>Date: {{date}}</li>
            <li>Note: {{userNote}}</li>
          </ul>
        </body>
      </html>
    `,
    variables: ['userName', 'amount', 'recipientName', 'reference', 'fromAccount', 'toAccount', 'date', 'userNote'],
  }],
  ['alert', {
    id: 'alert',
    name: 'Account Alert',
    subject: 'Alert: {{alertType}} on your account',
    body: `
      <html>
        <body>
          <h2 style="color: #cc0000;">Account Alert</h2>
          <p>Hi {{userName}},</p>
          <p>{{alertMessage}}</p>
          <p>If this wasn't you, please contact support immediately.</p>
        </body>
      </html>
    `,
    variables: ['userName', 'alertType', 'alertMessage'],
  }],
  ['large_transaction', {
    id: 'large_transaction',
    name: 'Large Transaction Alert',
    subject: 'Large transaction alert: {{amount}} on {{fromAccount}}',
    body: `
      <html>
        <body>
          <h2 style="color: #cc0000;">Large Transaction Detected</h2>
          <p>Hi {{userName}},</p>
          <p>A {{alertReason}} transaction of <strong>{{amount}}</strong> was processed on your account.</p>
          <ul>
            <li>From: {{fromAccount}}</li>
            <li>To: {{toAccount}}</li>
            <li>Counterparty: {{recipientName}}</li>
            <li>Date: {{date}}</li>
            <li>Reference: {{reference}}</li>
          </ul>
          <p>If you do not recognize this activity, contact support immediately.</p>
        </body>
      </html>
    `,
    variables: ['userName', 'alertReason', 'amount', 'fromAccount', 'toAccount', 'recipientName', 'date', 'reference'],
  }],
]);

export interface LargeTransactionAlertVariables {
  userName: string;
  alertReason: string;
  amount: string;
  fromAccount: string;
  toAccount: string;
  recipientName: string;
  date: string;
  reference: string;
}

export class NotificationService {
  private transporter: Transporter | null = null;

  constructor(transporter?: Transporter) {
    // Allow tests / callers to inject a transporter. Otherwise build one from
    // SMTP_* environment variables when they are configured.
    if (transporter) {
      this.transporter = transporter;
    } else if (process.env.SMTP_HOST) {
      this.transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        auth: process.env.SMTP_USER
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
          : undefined,
      });
    }
  }

  /**
   * Render an email template with the provided variables.
   *
   * BUG: Variables are inserted directly into the HTML template via
   * string replacement without sanitization. If a user sets their name
   * to something like '<script>alert("xss")</script>', it will be
   * rendered as raw HTML in the email. This is a stored XSS vulnerability
   * since the user's name is stored in the database and rendered in emails
   * sent to other users (e.g., payment confirmations).
   */
  renderTemplate(templateId: string, variables: Record<string, string>): { subject: string; html: string } {
    const template = templates.get(templateId);
    if (!template) {
      throw new Error(`Template '${templateId}' not found`);
    }

    let subject = template.subject;
    let html = template.body;

    // Replace template variables — no sanitization of user-provided values
    for (const [key, value] of Object.entries(variables)) {
      const placeholder = `{{${key}}}`;
      subject = subject.replace(new RegExp(placeholder.replace(/[{}]/g, '\\$&'), 'g'), value);
      html = html.replace(new RegExp(placeholder.replace(/[{}]/g, '\\$&'), 'g'), value);
    }

    return { subject, html };
  }

  getTemplate(templateId: string): NotificationTemplate | undefined {
    return templates.get(templateId);
  }

  listTemplates(): NotificationTemplate[] {
    return Array.from(templates.values());
  }

  /**
   * Send a notification email. Uses the configured SMTP transport when
   * SMTP_HOST is set, otherwise falls back to a no-op mock (useful for
   * local development and tests).
   */
  async sendEmail(to: string, templateId: string, variables: Record<string, string>): Promise<{ messageId: string }> {
    const { subject, html } = this.renderTemplate(templateId, variables);

    if (this.transporter) {
      const from = process.env.SMTP_FROM || 'no-reply@finserv.local';
      const info = await this.transporter.sendMail({ from, to, subject, html });
      return { messageId: info.messageId || `msg-${Date.now()}` };
    }

    // Mock email sending when no transport is configured
    console.log(`[EMAIL] To: ${to}, Subject: ${subject}`);
    return { messageId: `msg-${Date.now()}` };
  }

  /**
   * Send a large-transaction alert. Convenience wrapper around sendEmail
   * that renders the 'large_transaction' template.
   */
  async sendLargeTransactionAlert(
    to: string,
    variables: LargeTransactionAlertVariables
  ): Promise<{ messageId: string }> {
    return this.sendEmail(to, 'large_transaction', { ...variables });
  }

  /**
   * Send a batch of notifications. Used for monthly statements.
   */
  async sendBatch(
    recipients: Array<{ email: string; variables: Record<string, string> }>,
    templateId: string
  ): Promise<{ sent: number; failed: number }> {
    let sent = 0;
    let failed = 0;

    for (const recipient of recipients) {
      try {
        await this.sendEmail(recipient.email, templateId, recipient.variables);
        sent++;
      } catch {
        failed++;
      }
    }

    return { sent, failed };
  }
}
