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
