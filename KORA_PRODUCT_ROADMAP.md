# KORA PRODUCT ROADMAP

**Product:** Kora Systems — "The Operating System for African SMEs"
**Flagship products (first to market):** SwiftPOS + SalesPilot
**Repository:** `c:\Users\Phemcode\Documents\Jobs\Clients\KoraSystems`
**Based on:** KORA_TECHNICAL_AUDIT.md (Phase 1 audit complete)

---

## 1. Product Vision & Positioning

> "The Operating System for African SMEs." — a unified ecosystem that helps African businesses manage daily operations, understand performance, manage inventory, connect with suppliers, serve customers, and eventually access financial services through licensed partners.

**Ecosystem architecture (supported by current schema):**
| Product | Role | Status |
|---------|------|--------|
| **SwiftPOS** | Point of Sale + Inventory (till, stock, sales, receipts) | Live (hardened in Phase 1) |
| **SalesPilot** | Sales analytics, BI, demand forecasting | Live (analytics being expanded) |
| **Kora SME Portal** | Central business management (`/sme/*`) | Live |
| **Kora Supplier Exchange** | Supplier & procurement network (`/supplier/*`) | Partial — models exist, no network workflow |
| **Kora Customer Portal** | Customer engagement & commerce (`/customer/*`) | Partial — basic shop |
| **Kora Financial Services** | Partner-backed financial services | Future — simulated only |
| **Kora Admin** | Platform-wide management (`/admin/*`) | Live |

**Immediate commercial priority:** Make SwiftPOS and SalesPilot reliable, independently marketable, subscription-generating products before expanding into financial services and the wider ecosystem.

---

## 2. Tier & Entitlement Ladder (from `@kora/auth/entitlements.ts`)

| Tier | Price (KES/mo) | Apps unlocked | Secondary roles | Limits |
|------|---------------|---------------|-----------------|--------|
| FREE (Starter) | 0 | SalesPilot | — | 3 seats, 50 products, 200 sales/mo, 1 till |
| STANDARD (Growth) | 2,500 | SalesPilot + SwiftPOS | SUPPLIER | 15 seats, 1,000 products, 5,000 sales/mo, 5 tills, 30-day trial |
| METAL (Enterprise) | 7,500 | SalesPilot + SwiftPOS (+Neobank future) | SUPPLIER | Unlimited everything, 30-day trial |

**Commercial rule:** SwiftPOS is the first paid upgrade (STANDARD). SalesPilot is the free entry point. Monetization flows: subscription → SwiftPOS till/stock → SalesPilot reporting → (later) Neobank credit.

---

## 3. Roadmap by Phase

### Phase 1 — SwiftPOS + SalesPilot Reliability (NOW) ✅ In Progress

**Goal:** Make both products reliable and independently marketable.

**Completed (this audit):**
- Till open/close APIs (`POST /api/tills/open`, `/api/tills/close`)
- POS sale recording repointed from CUSTOMER-scoped `/api/checkout` to SME-scoped `/api/sales`
- Product SKU uniqueness bug fixed (`findFirst({smeId, sku})`)
- SalesPilot revenue endpoint (`GET /api/sales-pilot/revenue`)
- Correlation IDs + login rate-limiting layer in middleware
- Unit tests: password (4), ledger posting (6), sales-agent/forecast (5)
- Receipt issuance verified (already existed, tenant-scoped, idempotent)

**Still to complete in Phase 1:**
1. Fix pre-existing typecheck errors (`ledger/route.ts`, `account/delete.ts`, `account/export.ts`, `config-validator.ts`) so `pnpm typecheck` and `pnpm build` pass clean.
2. Add centralized API error-handling wrapper so every route returns consistent error shapes.
3. Complete SalesPilot reporting: top-products, sales trend, period comparison, customer retention.
4. Add end-to-end test for the full till → sale → receipt → close flow.
5. Seed/demo data validation against the new till routes.

**Exit criteria:** `pnpm typecheck` clean, `pnpm build` passes, till open→sale→receipt→close E2E works, SalesPilot revenue + top-products live, 15+ passing tests.

**Target:** Q4 2026 (per repo roadmap; re-scoped from original Q1 2025).

---

### Phase 2 — Supplier Ecosystem & Replenishment (Q1 2027)

**Goal:** Close the inventory loop: SME buys from suppliers, receives stock, reconciles invoices.

| Feature | Description | Depends on |
|---------|-------------|------------|
| Purchase orders | SME creates `Order` → supplier confirms/ships/delivers | `Order`/`OrderItem` models exist |
| Supplier invoices | `Invoice` model exists; supplier issues, SME pays | `Invoice` model exists |
| Stock replenishment | Receive PO → adjust inventory via `/api/inventory/adjust` | Till + inventory APIs |
| Supplier network | Discover suppliers, rate them, place orders | Supplier profiles exist |
| Supplier portal | `/supplier/*` invoices/orders workflow | Partial UI exists |

**Exit criteria:** SME can place a PO, supplier confirms, stock received, invoice matched and paid.

**Target:** Q1 2027.

---

### Phase 3 — Financial Services & Licensed Partners (H2 2027)

**Goal:** Credit, disbursement, and regulated financial services via licensed partners.

| Feature | Description | Gate |
|---------|-------------|------|
| Loan applications | `Loan` + `Repayment` models exist; credit scoring live | `BLOCKED_NO_PARTNER` until licensed partner |
| Disbursement provider | `@kora/disbursement` gate; `MpesaProvider`/`PartnerProvider` ready | `DISBURSEMENT_PROVIDER=mpesa|partner` + CBK-licensed partner |
| Neobank (real) | Accounts, cards, savings (currently simulated) | Licensed partner + regulatory approval |
| eTIMS (KRA) | Electronic Tax Invoice Management System | KRA integrator approval |

**Exit criteria:** First real (non-simulated) disbursement through a licensed partner.

**Target:** H2 2027.

---

## 4. Commercial Milestones

| Milestone | Measure | Target |
|-----------|---------|--------|
| First paying SwiftPOS subscriber | STANDARD tier, KES 2,500/mo | End of Phase 1 |
| 5 pilot SMEs converting to paid | Active subscriptions | End of Phase 1 |
| SalesPilot analytics upsell | Revenue report adoption | End of Phase 1 |
| First supplier PO transacted | Order → delivery → invoice | End of Phase 2 |
| First licensed-partner disbursement | Real money movement | End of Phase 3 |

**Pricing note:** All prices in KES (Kenya-priced platform). Yearly = 10× monthly (2 months free). Billing via M-Pesa.

---

## 5. What Is NOT on the Near-Term Roadmap

| Item | Reason |
|------|--------|
| Native mobile apps (React Native / Flutter) | Deferred; web PWA is the channel |
| Cross-border / multi-currency | KES-only for now |
| Real M-Pesa production without licensed partner | Fail-closed by design (`DISBURSEMENT_PROVIDER=simulated`) |
| Push notifications / email marketing | SMTP optional; not revenue-critical |
| Full offline conflict handling | Phase 1 does basic sync; conflict resolution later |

---

## 6. Roadmap Maintenance Rule

This document and the `## Roadmap` / `## Product Readiness Communication` tables in `README.md` must be kept in sync whenever a phase status changes.

