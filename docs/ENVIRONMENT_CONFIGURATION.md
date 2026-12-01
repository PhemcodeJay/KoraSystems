# Environment Configuration

## .env.example Audit

### WARNING: Example Wallet Addresses
The following example wallet addresses were found in `.env.example` and must **NOT** be used in production:
- `TRON_FEE_WALLET` — example placeholder address
- `SOLANA_FEE_WALLET` — example placeholder address
- `TRON_DEPOSIT_WALLET` — example placeholder address
- `SOLANA_DEPOSIT_WALLET` — example placeholder address

These have been removed from `.env.example` and replaced with clear replacement instructions. **Do not use example addresses as actual deposit destinations.**

### NEXT_PUBLIC Variables Review
Only genuinely public configuration should use `NEXT_PUBLIC_` prefix. Key variables:

| Variable | Status | Reason |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ Public | Required by Supabase client |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | ✅ Public | Required by Supabase client |
| `NEXT_PUBLIC_APP_URL` | ✅ Public | Canonical origin for Open Graph/social cards |
| `NEXT_PUBLIC_TRON_FEE_WALLET` | ❌ Removed | Wallet address exposed to frontend — security risk |
| `NEXT_PUBLIC_SOLANA_FEE_WALLET` | ❌ Removed | Wallet address exposed to frontend — security risk |
| `NEXT_PUBLIC_TRON_DEPOSIT_WALLET` | ❌ Removed | Wallet address exposed to frontend — security risk |
| `NEXT_PUBLIC_SOLANA_DEPOSIT_WALLET` | ❌ Removed | Wallet address exposed to frontend — security risk |

## Required Production Configuration

### Database
- `DATABASE_URL` — PostgreSQL with `sslmode=require`
- `DIRECT_URL` — Direct connection for Prisma
- Use `kora_app` role, NOT instance owner

### Authentication
- `SESSION_SECRET` — `openssl rand -base64 48`
- `JWT_SECRET` — `openssl rand -base64 48`
- Must be fresh random values, not template `REPLACE_ME`

### M-Pesa Daraja
- `MPESA_ENVIRONMENT` — `"sandbox"` or `"production"`
- `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`
- `MPESA_SHORTCODE`, `MPESA_TILL_NUMBER`, `MPESA_PAYBILL`
- `MPESA_PASSKEY`, `MPESA_C2B_SECRET`

### AI
- `OPENAI_API_KEY`, `GEMINI_API_KEY` — server-side only
- `AI_PROVIDER` — `"openai"`, `"gemini"`, or empty

### App
- `PORT` — default `3000`
- `NEXT_PUBLIC_APP_URL` — must point at real domains, not localhost

### Demo Mode Guards
- `KORA_DEMO_PASSWORD` — must be removed in production or guarded with `KORA_ALLOW_DEMO_LOGIN=true`
- `KORA_ALLOW_DEMO_LOGIN` — `"true"` enables demo password; empty/`false` in production
- `KORA_SEED_DEMO` — must be `false` in production

### Disbursement Safety
- `DISBURSEMENT_PROVIDER` — defaults to `"simulated"`; never `"mpesa"` or `"partner"` in production without licensed partner