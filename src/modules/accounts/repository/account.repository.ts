import { v4 as uuidv4 } from 'uuid';
import { Account } from '../../../shared/types';

// In-memory store simulating a database
const accounts: Map<string, Account> = new Map();

export class AccountRepository {
  async findById(id: string): Promise<Account | null> {
    return accounts.get(id) || null;
  }

  async findByUserId(userId: string): Promise<Account[]> {
    return Array.from(accounts.values()).filter((a) => a.userId === userId);
  }

  async create(data: Omit<Account, 'id' | 'createdAt' | 'updatedAt'>): Promise<Account> {
    const account: Account = {
      ...data,
      id: `ACC-${uuidv4().substring(0, 8).toUpperCase()}`,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    accounts.set(account.id, account);
    return account;
  }

  /**
   * Update account balance.
   * NOTE: This reads the current balance, computes the new balance,
   * then writes it back. In a concurrent environment this creates a
   * TOCTOU race condition — two simultaneous updates can both read
   * the same balance and one update gets lost. Should use a database
   * transaction with SELECT ... FOR UPDATE or an atomic UPDATE query.
   */
  async updateBalance(id: string, delta: number): Promise<Account> {
    const account = accounts.get(id);
    if (!account) {
      throw new Error(`Account ${id} not found`);
    }

    // Read current balance
    const currentBalance = account.balance;

    // Simulate async DB operation
    await new Promise((resolve) => setTimeout(resolve, 1));

    // Write new balance — race window: another update could have
    // modified the balance between our read and this write
    account.balance = currentBalance + delta;
    account.updatedAt = new Date();

    accounts.set(id, account);
    return account;
  }

  async updateStatus(id: string, status: Account['status']): Promise<Account> {
    const account = accounts.get(id);
    if (!account) {
      throw new Error(`Account ${id} not found`);
    }
    account.status = status;
    account.updatedAt = new Date();
    accounts.set(id, account);
    return account;
  }

  async findAll(): Promise<Account[]> {
    return Array.from(accounts.values());
  }

  async delete(id: string): Promise<void> {
    accounts.delete(id);
  }
}
