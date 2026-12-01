# Database Hardening

## A. SKU and Barcode Tenant-Scoped Uniqueness

- **Before**: `sku String @unique` and `barcode String? @unique` — globally unique across all businesses
- **After**: `@@unique([smeId, sku])` and `@@unique([smeId, barcode])` — unique per SME tenant
- **Migration**: Inspect for duplicates within each SME before applying; preserve existing records
- **Verification**: Two different SMEs can have same SKU/barcode; one SME cannot duplicate its own

## B. Sale Payment Status Default

- **Before**: `paymentStatus PaymentStatus @default(COMPLETED)` — sales automatically marked as completed
- **After**: `paymentStatus PaymentStatus @default(PENDING)` — sales default to pending until payment is verified
- **Rationale**: Sale must not become completed merely because API omitted payment status; cash payment requires recorded confirmation; M-Pesa requires verified provider evidence; unpaid sales remain pending; failed payments cannot become completed; duplicate callbacks cannot create duplicate payment records

## C. Offline Client Identifiers (ClientId)

- **Before**: `clientId String? @unique` — globally unique across all businesses and devices
- **After**: `@@unique([smeId, clientId])` — unique per SME per device
- **Rationale**: Client identifiers from offline POS devices must be idempotent across businesses and devices; multiple businesses can have devices with the same clientId; duplicate requests within the same SME are rejected; retry attempts and interrupted synchronization are handled safely; replayed operations do not create duplicate records

## D. Financial Precision

- **Before**: Inconsistent use of Int and Decimal for financial values; some fields lacked proper precision
- **After**: All monetary values use `Decimal` with appropriate `@db.Decimal(14, 2)` precision in PostgreSQL
- **Key fields**: Product.price, Sale.totalAmount, Invoice.totalAmount, Loan.principal, Savings.balance, etc.
- **No JavaScript floating-point arithmetic for money**: Database-level DECIMAL ensures exact arithmetic

## E. Database Integrity

### Foreign Keys

- SME → Users: `onDelete: Cascade`
- SME → SmeMembers: `onDelete: Cascade`
- SME → SmeSubscriptions: `onDelete: Cascade`
- Product → Supplier: `onDelete: SetNull`
- Order → Supplier: `onDelete: Restrict`
- Invoice → Supplier: `onDelete: SetNull`
- Loan → SME: `onDelete: Cascade`
- Repayment → Loan: `onDelete: Cascade`
- BNPL → SME: `onDelete: Cascade`
- BNPL → Customer: `onDelete: Cascade`

### Unique Constraints

- `@@unique([smeId, sku])` on Product
- `@@unique([smeId, barcode])` on Product
- `@@unique([smeId, clientId])` on Product
- `@@unique([smeId, clientId])` on Sale
- `orderNumber String @unique` on Order — global, consider tenant scoping
- `loanNumber String @unique` on Loan — global, consider tenant scoping
- `invoiceNumber String @unique` on Invoice — global, consider tenant scoping
- `reference String @unique` on Transaction — global

### Check Constraints (Recommended)

- `price > 0` on Product
- `costPrice >= 0` on Product (when present)
- `stockQuantity >= 0` on Product
- `lowStockThreshold >= 0` on Product
- `quantity > 0` on SaleItem
- `unitPrice > 0` on SaleItem

### Transaction Isolation

- Prisma uses `Read Committed` isolation level
- Critical business operations should use explicit transactions
- Concurrent stock updates require optimistic locking or database-level locking

### Migration Rollback

- Incremental and reversible migrations
- Never run `pnpm db:reset` in production
- Use `pnpm db:migrate deploy` for controlled deployment
- Test migrations in staging before production