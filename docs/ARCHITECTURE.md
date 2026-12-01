# KoraSystems Architecture Documentation

**Last inspected:** Current session  

## 2. Package Responsibilities

### `@kora/platform` (root)
- Workspace scripts and turbo.json configuration
- Dependency management and engines
- **Fixed issue:** turbo.json invalid top-level keys

### `@kora/admin` (apps/admin)
- Full Next.js application serving all surfaces

## 3. Architecture Patterns

### 3.1 Tenant Isolation

## 4. Data Flow Patterns

### 4.1 Sales Workflow (SwiftPOS)

## 5. Known Architecture Gaps (from Audit)

### 5.1 Missing Cross-Cutting Concerns
- **No centralized error handling** - each route handler manages its own errors
- **No request correlation IDs** - difficult to trace requests across services
- **No request timeout/abortion** - long-running operations can block

### 5.2 Tenant Isolation Risks
- **Some API routes may not filter by `smeId`** - needs verification
- **Supabase RLS policies** must align with Prisma `sme_id` filtering
- **Path traversal or ID manipulation** could expose other tenants' data

### 5.3 Missing Middleware
- **No global rate limiting** - expensive endpoints unprotected
- **No request logging correlation** - errors hard to trace
- **No security headers** beyond what Next.js CSP provides

### 5.3 Idempotency Gaps
- **M-Pesa callbacks** need idempotency key handling (currently manual reconciliation)
- **Duplicate sales prevention** - relies on client-side checks
- **Ledger entry duplication** - application code responsibility

---

# KoraSystems Architecture

## Repository Overview

### Monorepo Structure
- **Package Manager**: pnpm 9.15.9
- **Build Tool**: Turborepo 2.11.4
- **Node.js**: ">=20"
- **Framework**: Next.js 14 with React 18
- **Language**: TypeScript
- **Database**: PostgreSQL with Prisma ORM 6
- **Schema**: `kora` schema in PostgreSQL

### Workspace Packages
1. `@kora/platform` — root workspace configuration, scripts
2. `@kora/admin` — apps/admin Next.js application (full UI and API)
3. `@kora/database` — Prisma schema, migrations, generated client
4. `@kora/auth` — Supabase auth, sessions, guards, password, entitlements
5. `@kora/brand` — Brand constants, product names
6. `@kora/disbursement` — Loan disbursement provider gate
7. `@kora/ledger` — Double-entry posting helpers

### Primary Entry Point
- `apps/admin` — Next.js 14 application serving all platform surfaces
- SwiftPOS, SalesPilot, Neobank, SME dashboard, supplier, customer, and admin console are routes on this single app
- Single origin for all products = one origin, one set of credentials, one authentication flow
```typescript
// Example: global error handler, rate limiting, correlation IDs
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  // Correlation ID
  const correlationId = crypto.randomUUID();
  const response = NextResponse.next({
    request: {
      headers: {
        'x-correlation-id': correlationId,
      },
    },
  });
  response.headers.set('x-correlation-id', correlationId);
  return response;
}
```

### 6.2 Enhance Tenant Isolation
```typescript
// Example: middleware that enforces smeId filtering
import { prisma } from '@kora/database';

export async function withTenantAccess<Fn extends (...args: any[]) => Promise<any>>(
  fn: Fn,
  smeId: string
) {
  return await prisma.$transaction(async (tx) => {
    // Verify user has access to this SME
    const userHasAccess = await tx.user.findFirst({
      where: {
        id: session.userId,
        OR: [{ sme: { id: smeId } }, { role: 'ADMIN' }],
      },
    });
    if (!userHasAccess) {
      throw new ForbiddenError('No access to this business');
    }
    return await fn();
  });
}
```

### 6.3 Add Global Error Handling
```typescript
// Example: centralized error handler
export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public correlationId?: string
  ) {
    super(message);
    this.name = 'AppError';
  }
}
```

---

## 7. Architecture Compliance Status

| Concern | Status | Notes |
|---------|--------|-------|
| Tenant isolation | ⚠️ Partially verified | Need to verify all API routes filter by smeId |
| Double-entry ledger | ✅ Implemented | Transaction + LedgerEntry model with debit/credit |
| Tier-based entitlements | ✅ Implemented | resolveEntitlements() pure function |
| Session management | ✅ Implemented | HMAC-signed cookie, DB re-read on every request |
| Fail-closed disbursement | ✅ Implemented | BLOCKED_NO_PARTNER, no funds move by default |
| Brand tokens | ✅ Implemented | Single source of truth, verifyBrand() in CI |
| Package boundaries | ✅ Defined | 7 packages + 1 app with clear responsibilities |
| TypeScript strict | ✅ Partially | 4 critical errors fixed, more may exist |

---

## 7. Next Architecture Actions

1. Verify tenant isolation across all API routes (inspect each route handler)
2. Add request correlation IDs and global error middleware
3. Enforce rate limiting on expensive endpoints
4. Complete AI package inspection and provider abstraction
5. Document API contract with consistent response formats
6. Add integration tests for authentication, sales workflows, ledger posting
7. Create architecture decision records (ADRs) for key design choices

1. User creates sale → Prisma transaction with `simulated` flag
2. Stock deducted atomically (concurrency-safe)
3. Ledger entry created (balanced debits/credits)
4. M-Pesa callback verified (HMAC-SHA256)
5. Sale marked paid only after validated callback
6. Invoice generated if applicable

### 4.2 Authentication Flow
1. User signs in via Supabase
2. Session cookie created via `createSessionToken()`
3. `getSessionUser()` reads cookie + re-loads from DB
4. `requireRole()` / `requireScope()` checks authorization
5. Route handler guarded by `withAuth()` or `withAppAccess()`

### 4.3 Tier Upgrade Flow
1. User upgrades plan in database
2. `getSessionUser()` re-reads plan on next request
3. `resolveEntitlements()` computes new apps/roles
4. UI reflects new capabilities immediately

- **Prisma schema** uses `@@schema("kora")` - all business data in dedicated schema
- **Supabase auth** provides user identity; `smeId` resolved from session
- **Critical rule:** A business must never access another business's records by manipulating an API identifier
- **Verification needed:** All API routes filter by `smeId` from authenticated session

### 3.2 Double-Entry Ledger
- **Transaction** is the header; **LedgerEntry** contains debit/credit per posting
- **Rule:** Total debits must equal total credits per Transaction
- **All financial operations** must be atomic (database transactions)
- **Traceability:** Every operation via `Transaction.reference`, `LedgerEntry.narration`
- **No silently deleted/overwritten financial records**

### 3.3 Tier-Based Entitlements
- **FREE** → SalesPilot only (SME role)
- **STANDARD** → SalesPilot + SwiftPOS (+ Supplier role)
- **METAL** → SalesPilot + SwiftPOS + Neobank (+ Customer role)
- Entitlements resolved by pure function `resolveEntitlements()` (edge-compatible)
- Tier limits enforced server-side (seats, products, sales/month, tills, trial days)
- Pricing in KES, yearly billing via M-Pesa

### 3.4 Session Management
- HMAC-signed cookie (`kora_session`) carrying only `{userId, role, exp}`
- Re-load from database on every read (role changes, deactivations, plan downgrades apply immediately)
- `SESSION_SECRET` validation rejects placeholders and short values
- Cookie options: httpOnly, sameSite=lax, secure in production, 8-hour max age

### 3.5 API Route Pattern
- All protected endpoints use `withAuth()` or `withAppAccess()` guards
- `requireScope()` resolves full role set and tenant IDs
- `Scope` type includes: user, isAdmin, roles, hasRole(), smeId, supplierId, customerId, tier, planStatus, apps
- Admin always has access; other roles need profile checks

- **Fixed issue:** next.config.mjs invalid `pwa` key

### `@kora/database` (packages/database)
- Prisma schema and generated client
- Connection pooling for Neon PostgreSQL

### `@kora/brand` (packages/brand)
- Single source of truth for brand identity
- Product names, brand colors, verification

### `@kora/auth` (packages/auth)
- Supabase auth, sessions, guards, entitlements
- Comprehensive authorization system

### `@kora/disbursement` (packages/disbursement)
- Fail-closed loan disbursement gate
- `DISBURSEMENT_PROVIDER=simulated` by default

### `@kora/ledger` (packages/ledger)
- Double-entry posting helpers
- Very lightweight: re-exports from `@kora/brand`

### `@kora/ai` (packages/ai)
- Not yet inspected

**Repository:** https://github.com/PhemcodeJay/KoraSystems  
**Architecture type:** Modular monolith with pnpm workspaces and Turborepo

## 1. High-Level Overview

The platform is a **modular monolith** built with:

- **pnpm** as workspace package manager (v9.15.9, pinned in root `package.json`)
- **Turborepo** for task orchestration (build, test, typecheck, lint)
- **Next.js 14** as the single app (`apps/admin`) serving all UI surfaces
- **Prisma 6** as the ORM with PostgreSQL (Neon) as the database
- **Supabase** as the identity/auth provider
- **TypeScript strict mode** across all packages

## 1.1 Package Structure

