# Automated Testing

## Unit Tests

### Financial Calculations
- Test money rounding and precision
- Test that debits equal credits in ledger postings
- Test Decimal arithmetic for all financial values
- Test edge cases: zero amounts, maximum values

### Business Rules
- Test SKU/barcode uniqueness per SME
- Test payment status default to PENDING
- Test tenant isolation in all business operations
- Test offline sync idempotency

### Inventory Logic
- Test stock deduction is atomic with sale creation
- Test low-stock alert thresholds
- Test stock adjustment (in/out/correction)
- Test concurrency-safe stock updates prevent overselling

### Authorization
- Test IDOR prevented on all API routes
- Test cross-tenant access blocked
- Test role-based access control (SME, Supplier, Customer, Admin)
- Test frontend button hiding is NOT relied upon for security

## Integration Tests

### Authentication
- Test registration with valid/invalid data
- Test login with correct/incorrect password
- Test password reset flow
- Test email verification
- Test session creation and revocation
- Test role assignment and role-based access
- Test cross-tenant authentication (one SME cannot authenticate as another SME's user)

### PostgreSQL
- Test Prisma schema generates correctly
- Test migration setup and application
- Test database constraints are enforced
- Test foreign key cascade behavior
- Test unique constraint violations are caught
- Test transaction rollback on errors

### Tenant Isolation
- Test that one SME cannot read another SME's products
- Test that one SME cannot create another SME's sales
- Test that one SME cannot modify another SME's inventory
- Test that one SME cannot access another SME's customers
- Test that one SME cannot view another SME's financial records

### Sales Workflows
- Test product creation and assignment to SME
- Test stock receipt and stock adjustment
- Test sale creation with payment status PENDING
- Test payment completion flows (cash, M-Pesa)
- Test inventory deduction is atomic with sale
- Test sale void/reversal creates balancing ledger entries
- Test concurrency: two devices cannot sell same stock item

### Ledger Postings
- Test that every posted journal entry balances (debits = credits)
- Test balanced transactions are created correctly
- Test unbalanced transaction detection
- Test ledger entry creation for: sales, loan disbursements, repayments, savings deposits/withdrawals, BNPL, supplier payments, subscription fees
- Test that total debits equal total credits across ledger

### M-Pesa Callbacks
- Test STK Push initiation
- Test C2B validation callback
- Test C2B confirmation callback
- Test duplicate callback prevention (idempotency)
- Test failed transaction handling
- Test delayed callback recovery
- Test that sale is not marked paid until provider confirmation

### Supplier Workflows
- Test supplier registration
- Test purchase order creation (authorized SME only)
- Test order status tracking
- Test supplier invoice creation
- Test that non-authorized users cannot create orders for a supplier

### Customer Checkout
- Test customer registration
- Test product browsing and search
- Test cart operations
- Test checkout and order creation
- Test payment tracking
- Test order history

## End-to-End Tests

### Complete Business Workflow
1. Register a new SME (with onboarding flow)
2. Create a business user (SME owner or manager)
3. Add products (with SKU, barcode, pricing, stock)
4. Receive stock (stock receipt)
5. Record a sale (cart → sale creation → payment processing)
6. Process a payment (cash or M-Pesa STK Push)
7. Verify inventory deduction (stock reduced by sale items)
8. Verify ledger posting (balanced journal entry created)
9. Generate SalesPilot reports (revenue calculations from actual data)
10. Export reports (CSV/Excel export with authorized data)
11. Verify tenant isolation (second SME cannot see first SME's data)
12. Test offline synchronization (capture offline sale, sync when connectivity restored)

## Security Tests

### Unauthorized API Requests
- Test that unauthenticated requests to protected routes return 401/403
- Test that invalid sessions are rejected
- Test that forged session cookies are rejected

### Cross-Tenant Access
- Test that SME A cannot read SME B's products, sales, customers
- Test that SME A cannot modify SME B's inventory
- Test that SME A cannot export SME B's financial data
- Test that supplier A cannot access SME B's order data

### Privilege Escalation
- Test that regular SME users cannot access admin routes
- Test that regular SME users cannot promote themselves to ADMIN
- Test that supplier users cannot access SME-only features

### Invalid Sessions
- Test that expired sessions are rejected
- Test that revoked sessions are rejected
- Test that session fixation is prevented

### Duplicate Callbacks
- Test that duplicate M-Pesa C2B callbacks are rejected
- Test that replayed operation identifiers are rejected
- Test idempotency of payment status updates

### Duplicate Sales
- Test that duplicate sale submissions (same clientId) are rejected
- Test that offline sync does not create duplicate financial records

### Forged Payment Status
- Test that a sale cannot be marked COMPLETED without proper payment verification
- Test that PENDING sales remain pending without provider evidence
- Test that failed payments cannot become completed

### Rate Limiting
- Test that login endpoint is rate-limited
- Test that brute-force attempts are blocked
- Test that API endpoints have appropriate rate limits

### Sensitive Data Exposure
- Test that wallet addresses are not exposed via NEXT_PUBLIC_ variables
- Test that API secrets are not in browser-rendered HTML
- Test that database credentials are not in logs or responses