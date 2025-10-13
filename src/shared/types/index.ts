export interface Account {
  id: string;
  userId: string;
  name: string;
  balance: number;
  currency: string;
  status: 'active' | 'frozen' | 'closed';
  createdAt: Date;
  updatedAt: Date;
}

export interface Transaction {
  id: string;
  accountId: string;
  type: 'credit' | 'debit';
  amount: number;
  currency: string;
  description: string;
  category: string;
  timestamp: Date;
  metadata?: Record<string, string>;
}

export interface Payment {
  id: string;
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  currency: string;
  status: 'pending' | 'completed' | 'failed' | 'refunded';
  initiatedAt: Date;
  completedAt?: Date;
  reference: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'user' | 'auditor';
  passwordHash: string;
  createdAt: Date;
  lastLogin?: Date;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface NotificationTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  variables: string[];
}

export interface ReportConfig {
  startDate: Date;
  endDate: Date;
  accountId?: string;
  format: 'csv' | 'json';
  includeCategories?: string[];
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}
