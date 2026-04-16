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

All reporting endpoints require a valid bearer token (`Authorization: Bearer <token>`).
Full OpenAPI annotations live alongside each handler in
[`src/modules/reporting/controller/report.controller.ts`](src/modules/reporting/controller/report.controller.ts).

#### `GET /api/reports/export/:accountId?start=<ISO-date>&end=<ISO-date>`
CSV export of all transactions in the given date range.

```bash
curl -H "Authorization: Bearer $TOKEN" \
  "http://localhost:3000/api/reports/export/ACC-12345678?start=2025-01-01&end=2025-01-31" \
  -o transactions_2025-01.csv
```

Response (`text/csv`):
```csv
Date,Type,Amount,Currency,Description,Category
"2025-01-02","credit","5000","USD","Payroll","income"
"2025-01-05","debit","1200","USD","Rent","housing"
```

| Param       | In    | Required | Description                                         |
|-------------|-------|----------|-----------------------------------------------------|
| `accountId` | path  | yes      | Account identifier, e.g. `ACC-12345678`.            |
| `start`     | query | yes      | Inclusive start of the date range (ISO-8601 date).  |
| `end`       | query | yes      | End of the date range (ISO-8601 date).              |

#### `GET /api/reports/monthly/:accountId?year=<YYYY>&month=<1-12>`
Aggregated totals and per-category debit breakdown for a single month.

```bash
curl -H "Authorization: Bearer $TOKEN" \
  "http://localhost:3000/api/reports/monthly/ACC-12345678?year=2025&month=1"
```

Response (`application/json`):
```json
{
  "period": "2025-01",
  "startDate": "2025-01-01",
  "endDate": "2025-01-27",
  "transactionCount": 42,
  "totalCredits": 500000,
  "totalDebits": 320000,
  "netChange": 180000,
  "formattedCredits": "$5,000.00",
  "formattedDebits": "$3,200.00",
  "categoryBreakdown": { "housing": 120000, "food": 80000, "transit": 40000 }
}
```

Error responses: `400 INVALID_PARAMS` if `year` or `month` is missing/out of range;
`500 REPORT_FAILED` on underlying service errors.

#### `GET /api/reports/annual/:accountId?year=<YYYY>`
12-month rollup — one monthly summary per month plus year totals.

```bash
curl -H "Authorization: Bearer $TOKEN" \
  "http://localhost:3000/api/reports/annual/ACC-12345678?year=2025"
```

Response (`application/json`):
```json
{
  "year": 2025,
  "months": [ { "period": "2025-01", "totalCredits": 500000, "totalDebits": 320000 } ],
  "totals": { "credits": 6000000, "debits": 3800000, "transactions": 512 }
}
```

Error responses: `400 INVALID_PARAMS` if `year` is missing; `500 REPORT_FAILED` on
underlying service errors.
