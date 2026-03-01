import { AccountService } from '../service/account.service';

describe('Balance Operations', () => {
  let service: AccountService;

  beforeEach(() => {
    service = new AccountService();
  });

  it('should handle sequential credits and debits', async () => {
    const account = await service.createAccount('user1', 'Test', 'USD', 1000);
    await service.credit(account.id, 500);
    await service.debit(account.id, 200);
    const updated = await service.getAccount(account.id);
    expect(updated.balance).toBe(1300);
  });

  it('should reject negative amounts', async () => {
    const account = await service.createAccount('user1', 'Test', 'USD', 1000);
    await expect(service.credit(account.id, -100)).rejects.toThrow('Amount must be positive');
  });
});
