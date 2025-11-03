import { Account } from '../../../shared/types';
import { AccountRepository } from '../repository/account.repository';
import { isPositiveAmount } from '../../../shared/utils';

const repo = new AccountRepository();

export class AccountService {
  async createAccount(userId: string, name: string, currency: string, initialBalance: number = 0): Promise<Account> {
    return repo.create({
      userId,
      name,
      currency,
      balance: initialBalance,
      status: 'active',
    });
  }

  async getAccount(id: string): Promise<Account> {
    const account = await repo.findById(id);
    if (!account) {
      throw new Error(`Account ${id} not found`);
    }
    return account;
  }

  async getUserAccounts(userId: string): Promise<Account[]> {
    return repo.findByUserId(userId);
  }

  async credit(accountId: string, amount: number): Promise<Account> {
    if (!isPositiveAmount(amount)) {
      throw new Error('Amount must be positive');
    }
    return repo.updateBalance(accountId, amount);
  }

  async debit(accountId: string, amount: number): Promise<Account> {
    if (!isPositiveAmount(amount)) {
      throw new Error('Amount must be positive');
    }
    const account = await repo.findById(accountId);
    if (!account) {
      throw new Error(`Account ${accountId} not found`);
    }
    if (account.balance < amount) {
      throw new Error('Insufficient funds');
    }
    return repo.updateBalance(accountId, -amount);
  }

  async freezeAccount(id: string): Promise<Account> {
    return repo.updateStatus(id, 'frozen');
  }

  async closeAccount(id: string): Promise<Account> {
    const account = await repo.findById(id);
    if (!account) throw new Error(`Account ${id} not found`);
    if (account.balance !== 0) {
      throw new Error('Cannot close account with non-zero balance');
    }
    return repo.updateStatus(id, 'closed');
  }
}
