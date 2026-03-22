# Contributing to FinServ Platform

## Development Setup

1. Clone the repo
2. Run `npm install`
3. Copy `.env.example` to `.env`
4. Run `npm run dev` for development

## Code Standards

- **TypeScript strict mode** — no `any` types without justification
- **Monetary amounts** — should be stored as integer cents, not floating point dollars
- **Dates** — always store in UTC, convert to local timezone only for display
- **Tests** — all new features must have accompanying unit tests in `__tests__/`
- **API responses** — follow existing error code conventions (see error-handler.ts)

## Module Structure

Each module follows the controller/service/repository pattern:
- `controller/` — Express route handlers, input validation
- `service/` — Business logic
- `repository/` — Data access layer
- `__tests__/` — Unit and integration tests

## PR Process

1. Create a feature branch from `main`
2. Write tests first (TDD encouraged)
3. Ensure all tests pass: `npm test`
4. Ensure linting passes: `npm run lint`
5. Submit PR with description of changes

## Known Tech Debt

- Legacy bridge module needs timeout configuration
- Some currency operations still use floating point (tracked in issue backlog)
- Error handler categorization needs review
- Email template sanitization TODO
