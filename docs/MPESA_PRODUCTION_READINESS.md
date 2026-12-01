# M-Pesa Production Readiness

## Current Status
- DISBURSEMENT_PROVIDER defaults to "simulated" — no live disbursement
- MPESA_ENVIRONMENT "sandbox" — sandbox mode for development and testing
- Real M-Pesa operation disabled until licensed partner and provider credentials are in place

## Sandbox Integration Tests (Required Before Production)

### Prerequisites
1. Licensed disbursement partner contracted (CBK digital-credit perimeter)
2. Daraja app registered with Safaricom
3. Production Till/Paybill numbers from Safaricom
4. MPESA_PASSKEY and MPESA_C2B_SECRET from Safaricom
5. Secure tunnel (ngrok or similar) for callback URLs
6. Test SME in database with M-Pesa Till number configured

### Test Checklist

#### STK Push (Sandbox)
- STK Push initiation works with sandbox credentials
- User receives STK prompt on phone
- Successful STK push returns ResultCode 0
- Failed STK push (invalid number, insufficient funds) returns appropriate ResultCode
- Timeout handling: STK request times out after user doesn't complete payment
- Multiple attempt handling: user can attempt STK Push multiple times

#### C2B Validation Callback (Sandbox)
- Safaricom sends C2B validation callback to callback URL
- Server receives and parses the callback JSON
- HMAC-SHA256 signature verification (when MPESA_C2B_VERIFY_SIGNATURES=true)
- MPESA_C2B_SECRET configured and valid
- Validation response returns Status: Accepted to Safaricom
- Unknown or malformed callbacks rejected (return Status: Rejected)

#### C2B Confirmation Callback (Sandbox)
- Safaricom sends C2B confirmation callback after customer completes STK Push
- Server receives and parses the confirmation JSON
- Payment amount matches original STK Push amount
- Till number matches registered Till number
- Callback idempotency: same CheckoutID already processed → return committed status
- Sale marked paymentStatus: COMPLETED only after confirmed callback
- Ledger entry created via packages/ledger.post() (balanced debit/credit)
- Inventory deducted atomically with sale confirmation

#### Duplicate Callback Prevention
- Same CheckoutID sent twice → second request handled idempotently
- Reference key (transaction.reference) unique in database
- post() function checks for existing reference before writing
- No duplicate payment records from replayed callbacks

#### Failed Transaction Handling
- User aborts STK Push before completing payment
- Network timeout during STK Push
- Insufficient funds — phone shows "Insufficient Funds"
- Expired STK request — timeout URL called
- Sale remains PENDING — not automatically marked COMPLETED
- No ledger entry for failed transactions
- User can retry STK Push

#### Delayed Callback Recovery
- Callback not received within expected timeframe
- Server retries callback delivery (idempotent)
- Sale status checked after callback timeout
- If no confirmation → sale remains PENDING, stock not permanently deducted
- Manual reconciliation workflow available