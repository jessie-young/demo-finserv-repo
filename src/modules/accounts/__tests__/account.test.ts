import { AccountService } from '../service/account.service';

describe('AccountService', () => {
  let service: AccountService;

  beforeEach(() => {
    service = new AccountService();
  });

  describe('createAccount', () => {
    it('should create an account with initial balance', async () => {
      const account = await service.createAccount('user1', 'Checking', 'USD', 1000);
      expect(account.name).toBe('Checking');
      expect(account.balance).toBe(1000);
      expect(account.status).toBe('active');
    });
  });

  describe('credit and debit', () => {
    it('should credit an account', async () => {
      const account = await service.createAccount('user1', 'Checking', 'USD', 1000);
      const updated = await service.credit(account.id, 500);
      expect(updated.balance).toBe(1500);
    });

    it('should reject debit exceeding balance', async () => {
      const account = await service.createAccount('user1', 'Checking', 'USD', 100);
      await expect(service.debit(account.id, 200)).rejects.toThrow('Insufficient funds');
    });
  });
});
