import { PaymentService } from '../service/payment.service';
import { NotificationService } from '../../notifications/service/notification.service';
import { TransactionService } from '../../transactions/service/transaction.service';
import { AccountService } from '../../accounts/service/account.service';

describe('PaymentService — large transaction notifications', () => {
  let accountService: AccountService;
  let notificationService: NotificationService;
  let sendLargeTransactionAlert: jest.SpyInstance;

  beforeEach(() => {
    accountService = new AccountService();
    notificationService = new NotificationService();
    sendLargeTransactionAlert = jest
      .spyOn(notificationService, 'sendLargeTransactionAlert')
      .mockResolvedValue({ messageId: 'msg-test' });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  async function seedAccounts(initialBalance = 100_000) {
    const from = await accountService.createAccount('user-1', 'Checking', 'USD', initialBalance);
    const to = await accountService.createAccount('user-2', 'Savings', 'USD', 0);
    return { from, to };
  }

  it('fires a large_transaction alert when a single payment exceeds the threshold', async () => {
    const { from, to } = await seedAccounts();
    const service = new PaymentService(notificationService, new TransactionService());

    await service.processPayment(from.id, to.id, 15_000, 'USD', {
      alertEmail: 'customer@example.com',
      alertUserName: 'Jane',
      recipientName: 'Acme Corp',
    });

    expect(sendLargeTransactionAlert).toHaveBeenCalledTimes(1);
    const [email, variables] = sendLargeTransactionAlert.mock.calls[0];
    expect(email).toBe('customer@example.com');
    expect(variables.alertReason).toBe('single');
    expect(variables.recipientName).toBe('Acme Corp');
    expect(variables.amount).toContain('15,000');
  });

  it('does not fire an alert for payments below the threshold', async () => {
    const { from, to } = await seedAccounts();
    const service = new PaymentService(notificationService, new TransactionService());

    await service.processPayment(from.id, to.id, 500, 'USD', {
      alertEmail: 'customer@example.com',
    });

    expect(sendLargeTransactionAlert).not.toHaveBeenCalled();
  });

  it('honours a custom per-account single-transaction threshold', async () => {
    const { from, to } = await seedAccounts();
    const service = new PaymentService(notificationService, new TransactionService());

    await service.processPayment(from.id, to.id, 1_000, 'USD', {
      alertEmail: 'customer@example.com',
      thresholds: { singleTransaction: 500 },
    });

    expect(sendLargeTransactionAlert).toHaveBeenCalledTimes(1);
    expect(sendLargeTransactionAlert.mock.calls[0][1].alertReason).toBe('single');
  });

  it('fires a daily-cumulative alert when recorded activity crosses the daily limit', async () => {
    const { from, to } = await seedAccounts();
    const transactionService = new TransactionService();
    const service = new PaymentService(notificationService, transactionService);

    // Seed the account with prior activity that nearly fills the daily bucket.
    await transactionService.recordTransaction(from.id, 'debit', 45_000, 'USD', 'earlier debit', 'transfer');

    await service.processPayment(from.id, to.id, 6_000, 'USD', {
      alertEmail: 'customer@example.com',
    });

    expect(sendLargeTransactionAlert).toHaveBeenCalledTimes(1);
    expect(sendLargeTransactionAlert.mock.calls[0][1].alertReason).toBe('daily-cumulative');
  });

  it('skips the alert when no alertEmail is provided', async () => {
    const { from, to } = await seedAccounts();
    const service = new PaymentService(notificationService, new TransactionService());

    await service.processPayment(from.id, to.id, 25_000, 'USD');

    expect(sendLargeTransactionAlert).not.toHaveBeenCalled();
  });

  it('does not fail the payment when the notification transport errors', async () => {
    sendLargeTransactionAlert.mockRejectedValueOnce(new Error('smtp down'));
    const { from, to } = await seedAccounts();
    const service = new PaymentService(notificationService, new TransactionService());

    const payment = await service.processPayment(from.id, to.id, 25_000, 'USD', {
      alertEmail: 'customer@example.com',
    });

    expect(payment.status).toBe('completed');
    expect(sendLargeTransactionAlert).toHaveBeenCalledTimes(1);
  });
});
