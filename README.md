# FinServ Platform

A financial services backend platform handling accounts, payments, transactions, authentication, notifications, and reporting.

## Architecture

```
src/
  modules/
    accounts/     — Account management (CRUD, balance queries)
    auth/         — Authentication & JWT token management
    payments/     — Payment processing & currency handling
    transactions/ — Transaction ledger & history
    notifications/— Email & alert system
    reporting/    — CSV exports, monthly reports, analytics
  shared/
    utils/        — Currency formatting, date helpers, validators
    middleware/   — Auth middleware, error handler, rate limiter
    types/        — Shared TypeScript interfaces
  legacy/         — Legacy bridge code (deprecated, JS)
```

## Setup

```bash
npm install
cp .env.example .env
npm run dev
```

## Testing

```bash
npm test
npm run test:watch
```

## Team

- **Sarah Chen** (Senior Engineer) — Architecture, auth, shared utils
- **Marcus Johnson** (Mid-level) — Payments, transactions, reporting
- **Alex Rivera** (Junior) — Notifications, accounts, frontend
- **Priya Patel** (Former employee) — Legacy bridge, initial payment logic

## API Endpoints

### Auth
- `POST /api/auth/register` — Register new user
- `POST /api/auth/login` — Login and receive tokens
- `POST /api/auth/refresh` — Refresh access token
- `POST /api/auth/logout` — Invalidate refresh token

### Accounts
- `GET /api/accounts` — List user accounts
- `POST /api/accounts` — Create new account
- `GET /api/accounts/:id` — Get account details
- `POST /api/accounts/:id/credit` — Credit account
- `POST /api/accounts/:id/debit` — Debit account

### Payments
- `POST /api/payments` — Process payment
- `GET /api/payments/fees?amount=X` — Calculate fees
- `GET /api/payments/:id` — Get payment details
- `POST /api/payments/:id/refund` — Refund payment

### Transactions
- `GET /api/transactions/:accountId` — Get transaction history (paginated)
- `GET /api/transactions/:accountId/range?start=X&end=Y` — Filter by date range
- `GET /api/transactions/:accountId/categories` — Spending by category
- `POST /api/transactions` — Record transaction

### Notifications
- `GET /api/notifications/templates` — List email templates (admin)
- `POST /api/notifications/send` — Send notification
- `POST /api/notifications/preview` — Preview rendered template

### Reporting
- `GET /api/reports/export/:accountId?start=X&end=Y` — CSV export
- `GET /api/reports/monthly/:accountId?year=X&month=Y` — Monthly report
- `GET /api/reports/annual/:accountId?year=X` — Annual report
