# KORA SECURITY AUDIT

**Repository:** `c:\Users\Phemcode\Documents\Jobs\Clients\KoraSystems`
**Scope:** Authentication, authorization, tenant isolation, data handling, payments, API security, infrastructure config
**Classification:** Findings are stated as facts observed in code; no unverified feature is described as production-ready.

---

## 1. Authentication

| Control | Implementation | Status |
|---------|---------------|--------|
| Identity provider | Supabase (production); cookie session for demo/dev | Working |
| Session cookie | `kora_session`, HMAC-SHA256 signed, `{userId, role, exp}` only, 8-hour max age, `secure` in prod, `httpOnly`, `sameSite=lax` | Working |
| `SESSION_SECRET` | Must be ≥32 chars; placeholders (`change-me`, `secret`, `kora`, `dev`) rejected at startup — app refuses to boot on a forgeable secret | Working |
| Password hashing | scrypt N=32768/r=8/p=1/keylen=64, 16-byte random salt per password, `timingSafeEqual`, min 10/max 200 chars, common-password list rejection, `needsRehash()` for work-factor upgrades | Working |
| Password verification | Returns boolean only; never throws on malformed/corrupt hash; length compared before `timingSafeEqual` | Working |
| Session revocation | Via `user.isActive` flag; role/isActive/plan re-read from DB on every request (not trusted from cookie) | Working |
| Must-change-password | Admin reset sets `mustChangePassword`; layout redirects to `/account` until cleared | Working |
| Login rate limiting | Per-IP + per-email failure tracking, lockout after `MAX_FAILURES`, `Retry-After` header, periodic memory cleanup | Working |
| Demo mode | Shared password requires BOTH `KORA_DEMO_PASSWORD` and `KORA_ALLOW_DEMO_LOGIN=true`; two-key guard prevents accidental production enablement | Working (but simulated/shared — not for production) |

**Authentication gaps:**
- No multi-factor authentication (MFA) — not implemented.
- Session fixation: no explicit session rotation on login (cookie is set; old cookie remains valid until expiry). Moderate risk.
- `JWT_SECRET` is defined in `.env.example` but not visibly used in code — confirm it is consumed or remove.

## 2. Authorization & Tenant Isolation

| Control | Implementation | Status |
|---------|---------------|--------|
| Role model | `UserRole`: SME, SUPPLIER, CUSTOMER, ADMIN; `SmeMemberRole`: OWNER/MANAGER/CASHIER | Working |
| Guards | `withAuth`, `requireScope`, `requireRole`, `requireSme/Supplier/Customer`, `withAppAccess` — all throw `ForbiddenError`, converted to 401/403/402 responses | Working |
| Page-layout guards | `app/(app)/layout.tsx`, `sme/layout.tsx`, `admin/layout.tsx`, `pos/layout.tsx` (`guardApp("swiftpos")`) | Working |
| Entitlements | Tier → app mapping (FREE/STANDARD/METAL); tier limits enforced server-side best-effort (seats, products, sales/month, tills) | Working |
| Multi-tenant scoping | `smeId` column on SME, Sale, Product, Till, etc.; API routes filter by session `smeId`; ADMIN crosses tenants | Working |
| IDOR prevention | Route handlers validate `product.smeId === scope.smeId` before mutating; 404 (not 403) for other tenants' resources to avoid enumeration | Working |
| Granted-role profiles | `requireScope` resolves `smeId/supplierId/customerId` only when a profile row exists behind the granted role | Working |

**Authorization gaps:**
- **No Supabase RLS.** All tenant isolation is at the Prisma/application layer. If Supabase is the production auth provider, RLS policies must align with Prisma `sme_id` filtering (flagged in `docs/ARCHITECTURE.md`). Not verified.
- Some API routes may not filter by `smeId` — needs per-route verification (flagged in architecture doc).
- No request-level "act-as" audit trail for admin cross-tenant reads.

## 3. API Security

| Control | Implementation | Status |
|---------|---------------|--------|
| Input validation | Manual validation in each route (types, ranges, required fields); no shared Zod schema layer | Partially Implemented |
| Error handling | Each route manages its own errors; no centralized handler | Partially Implemented |
| Correlation IDs | Added to `src/middleware.ts` (`X-Request-ID` echoed or minted, stamped on every response) | Implemented in this audit |
| Rate limiting | Login endpoint rate-limited (per-IP + per-email). Other expensive endpoints NOT rate-limited. | Partially Implemented |
| Security headers | `next.config.mjs` `headers()`: CSP, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-store` on `/api/*` | Working |
| CSP | `default-src 'self'`; script/style/img/font/connect restricted; `unsafe-eval` only in dev | Working |
| Idempotency | Sale `clientId`, receipt `receiptNumber` with P2002 retry, ledger `reference` uniqueness in `post()` | Working |
| SQL injection | Prisma parameterized queries; one raw `$queryRaw` in seed with parameterized values | Working |

**API security gaps:**
- No centralized error handling — inconsistent error shapes across routes (flagged in architecture doc).
- No global rate limiting beyond login — expensive endpoints (forecast, sync, reports) unprotected.
- No request timeout/abortion on long-running operations (flagged in architecture doc).
- `POST /api/sales-pilot/insights` accepts `body.smeId` from admin without re-verifying the target SME exists — low risk but should validate.

## 4. Payments & Money Movement

| Control | Implementation | Status |
|---------|---------------|--------|
| Double-entry ledger | `Transaction` + `LedgerEntry`; `assertBalanced()` (debits===credits); `findUnbalanced()` audit helper | Working |
| Sale posting | `POST /api/sales` posts balanced legs in a serializable transaction with stock decrement | Working |
| Platform fee | `Sale.platformFee` posted to `PLATFORM_REVENUE` via `saleLegs()` | Working |
| M-Pesa STK | Daraja integration; sandbox by default (`MPESA_ENVIRONMENT`); real credentials required for production | Implemented but Unverified |
| M-Pesa C2B | Callback capture + manual reconciliation; HMAC-SHA256 verification optional (`MPESA_C2B_VERIFY_SIGNATURES`) | Partially Implemented |
| C2B idempotency | **Missing.** Callbacks lack idempotency-key handling; duplicate callbacks could double-count | **Gap (High)** |
| C2B signature verification | Opt-in; when enabled requires `MPESA_C2B_SECRET`; missing secret causes start-up error | Partially Implemented |
| Disbursement gate | Fail-closed: `DISBURSEMENT_PROVIDER` defaults to `simulated`; `SimulatedProvider` cannot move funds; loans park at `BLOCKED_NO_PARTNER`; `verify-gate.ts` asserts no money moves | Working |
| Simulated money flag | `simulated=true` on all seed transactions, savings, loans, BNPL, crypto; admin must badge demo data | Working |
| Crypto wallet separation | Fee treasury vs deposit hot wallet per chain; addresses never exposed via `NEXT_PUBLIC_` | Working |
| Crypto simulated mode | `CRYPTO_DEPOSITS_SIMULATED` default disabled/fail-closed | Working |

**Payments security gaps (high priority):**
- M-Pesa C2B callbacks have no idempotency key — a replayed callback could be reconciled twice.
- C2B signature verification is opt-in, not enforced by default.
- No webhook signature verification for M-Pesa STK result URLs.

## 5. Data Handling & Privacy

| Control | Implementation | Status |
|---------|---------------|--------|
| Data residency | Single `kora` schema in PostgreSQL (Neon); no cross-application table collisions | Working |
| PII minimisation | Session cookie carries minimal fields; phone/email unique but not indexed for search | Working |
| Password storage | `passwordHash` never selected into responses; explicit `select` on read paths | Working |
| Demo data segregation | All seed data `simulated=true`; demo password two-key guard | Working |
| Data retention / deletion | No automated retention policy or secure-delete workflow found | Not Implemented |
| Backup / restore | Documented (`docs/BACKUP_AND_RESTORE.md`): `pg_dump` of `kora` schema, PITR, retention 7d/30d | Documented only |
| Kenya Data Protection Act | Referenced in README (consent, purpose limitation, minimisation, secure deletion); details claimed in `.env.example` | Claimed, not verified in code |

**Data security gaps:**
- No automated data-retention or secure-deletion.
- PII (phone, email) is unique but there is no "right to be forgotten" endpoint.
- Backup/restore is documented but not automated or tested in code.


## 6. Infrastructure & Deployment

| Control | Implementation | Status |
|---------|---------------|--------|
| Environment loading | `next.config.mjs` loads repo-root `.env` before boot; does not overwrite existing env vars | Working |
| Connection pooling | `PRISMA_CONNECTION_LIMIT` capped (5 dev / 10 prod) to avoid Neon connection exhaustion | Working |
| Build | `output: "standalone"` removed (Windows EPERM symlink issue); workspace packages transpiled | Working |
| Prisma bundling | `@prisma/client` and `@kora/database` externalised from server bundle | Working |
| Vercel config | `vercel.json` present; production env vars must be set manually | Documented |
| Deploy | No CI pipeline found in repo (`docs/CI_CD.md` exists but no GitHub Actions/workflows inspected) | Not verified |

**Infrastructure gaps:**
- No CI/CD pipeline observed in repository (no `.github/workflows`).
- Production deployment is manual (Vercel env vars set by hand).
- `SESSION_SECRET`/`JWT_SECRET` rotation procedure documented but not automated.

## 7. Known Pre-existing Defects (security-relevant)

| # | Defect | Location | Risk |
|---|--------|----------|------|
| 1 | Typecheck errors in `ledger/route.ts`, `account/delete.ts`, `account/export.ts`, `config-validator.ts` | API routes | Build unreliable; could mask runtime errors |
| 2 | No Supabase RLS; tenant isolation only at Prisma layer | Data layer | Cross-tenant data exposure if app-layer check missed |
| 3 | M-Pesa C2B no idempotency keys | `app/api/mpesa/*` | Duplicate payment reconciliation |
| 4 | `app/` and `src/app/` API duplication | `apps/platform` | Inconsistent security behavior between two trees |

## 8. Recommended Security Remediations (priority order)

| Priority | Action | Rationale |
|----------|--------|-----------|
| P0 | Add idempotency keys to M-Pesa C2B callbacks | Prevent double-counting of payments |
| P0 | Fix pre-existing typecheck errors | Restore reliable builds/type safety |
| P1 | Enforce M-Pesa C2B signature verification by default (not opt-in) | Prevent callback forgery |
| P1 | Add global rate limiting to expensive API endpoints (forecast, sync, reports) | Prevent abuse/DoS |
| P1 | Centralized API error handler | Consistent, non-leaking error responses |
| P2 | Add Supabase RLS policies aligned with Prisma `sme_id` filtering | Defense-in-depth for tenant isolation |
| P2 | Add MFA and session rotation on login | Stronger authentication |
| P3 | Automate backup/restore testing; add data-retention + secure-delete | Operational resilience + compliance |
| P3 | Add CI/CD pipeline with typecheck/build/test gates | Prevent regressions |

## 9. Security Conclusion

The platform has strong foundations: HMAC-signed sessions, scrypt password hashing with per-password salts, secret validation at startup, tenant-scoped API routes, a balanced double-entry ledger, and a fail-closed disbursement gate. **It is not yet secure enough for production money movement** because M-Pesa C2B lacks idempotency and default signature verification, the build has pre-existing type errors, tenant isolation is application-layer only (no RLS), and there is no global rate limiting or centralized error handling. These must be resolved before any real funds or customer data are processed.

