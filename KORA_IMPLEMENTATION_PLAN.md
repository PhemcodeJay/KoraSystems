# KORA IMPLEMENTATION PLAN

**Repository:** `c:\Users\Phemcode\Documents\Jobs\Clients\KoraSystems`
**Based on:** KORA_TECHNICAL_AUDIT.md + KORA_PRODUCT_ROADMAP.md
**Method:** Incremental, no rebuild. Each stage is a pull-request-sized unit: implement → verify (typecheck/tests) → document → next stage.

---

## Stage 0 — Pre-conditions (do first)

Before any feature work, make the build trustworthy.

| # | Task | File(s) | Verification |
|---|------|---------|--------------|
| 0.1 | Fix `ledger/route.ts` — `ledgerPosting` property does not exist on PrismaClient | `apps/platform/src/app/api/ledger/route.ts` | `pnpm typecheck` clean |
| 0.2 | Fix `account/delete.ts` + `account/export.ts` — module resolution + type errors | `apps/platform/src/app/api/account/*` | `pnpm typecheck` clean |
| 0.3 | Fix `config-validator.ts` — `__dirname` vs `dirname` | `packages/auth/src/config-validator.ts` | `pnpm typecheck` clean |
| 0.4 | Run full `pnpm build` (turbo) and confirm all 7 packages build | All | Build succeeds |
| 0.5 | Add a root-level test script so `pnpm test` runs all package tests | `package.json` | `pnpm test` runs all suites |

**Exit criterion:** `pnpm typecheck`, `pnpm build`, `pnpm test` all green.

---

## Stage 1 — SwiftPOS Commercial Core (in progress)

| # | Task | File(s) | Verification |
|---|------|---------|--------------|
| 1.1 | Till open API | `app/api/tills/open/route.ts` (done) | Typecheck + manual test |
| 1.2 | Till close API | `app/api/tills/close/route.ts` (done) | Typecheck + manual test |
| 1.3 | POS sale endpoint fix | `src/lib/offline-sync.ts` → `/api/sales` (done) | SME cashier can complete a sale |
| 1.4 | Product SKU uniqueness fix | `app/api/products/route.ts` (done) | Product create with duplicate SKU per business |
| 1.5 | Receipt issuance verified | `app/api/receipts/route.ts` (already existed) | One receipt per sale, unique number |
| 1.6 | Till → Sale → Receipt → Close E2E test | New test file | Full cash-drawer shift works |

**Exit criterion:** An SME can open a till, ring up a sale (decrementing stock, posting to ledger), print a receipt, and close the till with a cash count — all verified by test.

---

## Stage 2 — SalesPilot Reporting & Analytics

| # | Task | File(s) | Verification |
|---|------|---------|--------------|
| 2.1 | Revenue endpoint | `app/api/sales-pilot/revenue/route.ts` (done) | Typecheck + tenant scoping |
| 2.2 | Top-products report | New route `GET /api/sales-pilot/top-products` | Ranked by revenue/units |
| 2.3 | Sales trend + period comparison | New route `GET /api/sales-pilot/trend` | Current vs prior period |
| 2.4 | Customer retention report | New route `GET /api/sales-pilot/retention` | Repeat buyers |
| 2.5 | Bulk export / upsert (`/api/sales-pilot/sync`) | Existing route; add tests | CSV/JSON export works |
| 2.6 | SalesPilot unit tests | `@kora/ai` + route tests | Forecast + revenue tested |

**Exit criterion:** SalesPilot has revenue, top-products, trend, and retention — enough to sell as a standalone analytics product.

---

## Stage 3 — Cross-Cutting Reliability (platform hardening)

| # | Task | File(s) | Verification |
|---|------|---------|--------------|
| 3.1 | Centralized API error handler | Wrapper/middleware | Consistent error shapes |
| 3.2 | Correlation IDs on all responses | `src/middleware.ts` (done) | `X-Request-ID` header present |
| 3.3 | Global rate limiting (non-login endpoints) | Middleware | Expensive endpoints protected |
| 3.4 | M-Pesa C2B idempotency keys | `app/api/mpesa/*` | No duplicate postings on replay |
| 3.5 | Security-headers review | `next.config.mjs` | CSP, frame-ancestors, etc. |
| 3.6 | `app/` vs `src/app/` API consolidation decision | `apps/platform` | One canonical API tree |

**Exit criterion:** Platform has centralized errors, correlation IDs, rate limiting, idempotent M-Pesa callbacks, and a single API surface.

---

## Stage 4 — eTIMS & Production Readiness (Kenya compliance)

| # | Task | File(s) | Verification |
|---|------|---------|--------------|
| 4.1 | eTIMS placeholder endpoint | New route | KRA investigation output |
| 4.2 | Production `.env` checklist enforced | `.env.example` + `check:deps` | No placeholder secrets in prod |
| 4.3 | Database migration for production | `prisma/migrations` | `pnpm db:migrate` applies clean |
| 4.4 | Demo mode disabled by production guard | `KORA_ALLOW_DEMO_LOGIN` | Cannot enable demo by accident |

**Exit criterion:** Ready to route production traffic on a real database with real secrets.

---

## Stage 5 — Phase 2 Scope (Supplier Exchange & Replenishment)

| # | Task | File(s) | Verification |
|---|------|---------|--------------|
| 5.1 | Purchase-order create/confirm/ship/deliver | `app/api/orders/*` | PO lifecycle works |
| 5.2 | Supplier invoice issue & pay | `app/api/invoices/*` | Invoice → payment |
| 5.3 | Receive stock → inventory adjust | `app/api/inventory/adjust` | Stock increases on receipt |
| 5.4 | Supplier discovery & ratings | Supplier profiles | SME can find/rate suppliers |

**Exit criterion:** SME can buy from a supplier, receive stock, and pay an invoice entirely in-platform.

---

## Verification Standards (every stage)

1. **Typecheck:** `pnpm typecheck` must be clean for touched packages.
2. **Tests:** Every new API route gets at least one test (happy path + error path).
3. **Tenant scoping:** Every data write/read is verified to respect `smeId` — no cross-tenant leakage.
4. **No simulated-money confusion:** Any route that touches money must clearly set/read `simulated` and never route simulated data as real.
5. **Build:** `pnpm build` must pass before merging a stage.

---

## Rollback Rule

Each stage is reversible:
- API routes: revert the route file; DB changes are additive migrations (no destructive drops).
- Tests: new test files can be removed without affecting production code.
- If `pnpm typecheck` or `pnpm build` fails after a stage, the stage is not complete — fix before proceeding.
