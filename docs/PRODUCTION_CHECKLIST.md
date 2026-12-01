# Production Checklist

## Dependency Installation
- [ ] pnpm install --frozen-lockfile succeeds
- [ ] All workspace packages present
- [ ] pnpm lint passes
- [ ] pnpm typecheck passes
- [ ] pnpm build succeeds

## CI/CD Pipeline
- [ ] .github/workflows/ci.yml runs fully
- [ ] Lint job passes
- [ ] Typecheck job passes
- [ ] Build job passes
- [ ] check-deps job passes
- [ ] Integration tests pass (PostgreSQL container)
- [ ] Production build job passes
- [ ] Branch protection rules configured
- [ ] main: all checks + 1 approval
- [ ] develop: lint + typecheck + build + 1 approval

## PostgreSQL and Prisma
- [ ] Prisma schema validates: pnpm db:generate passes
- [ ] Migration status checked: pnpm --filter @kora/database migrate status
- [ ] Tenant-scoped uniqueness: @@unique([smeId, sku]) and @@unique([smeId, barcode]) on Product
- [ ] Sale paymentStatus default: @default(PENDING) (not COMPLETED)
- [ ] ClientId tenant-scoped: @@unique([smeId, clientId]) on Product and Sale
- [ ] All financial fields use @db.Decimal with proper precision
- [ ] Foreign keys and cascade behavior verified
- [ ] No pnpm db:reset in production (documented safeguard)

## Authentication and Authorization
- [ ] Registration works with proper password hashing (scrypt)
- [ ] Login works with verified password
- [ ] Logout invalidates session
- [ ] Password hashing with scrypt (N=32768, r=8, p=1)
- [ ] Password strength validation (min 10 chars, reject common passwords)
- [ ] Password reset flow works
- [ ] Email verification flow
- [ ] Session expiration and revocation
- [ ] Secure cookies (httpOnly, secure, sameSite)
- [ ] Role-based access control (SME, Supplier, Customer, Admin)
- [ ] Permission-based access control via roleAssignments
- [ ] Cross-tenant access prevented (one SME cannot access another's data)
- [ ] IDOR prevention on all API routes
- [ ] Admin routes require explicit authorization (requireScope("ADMIN"))
- [ ] Never rely on hiding frontend buttons as authorization