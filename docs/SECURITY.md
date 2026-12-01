# Security Hardening

## API Route Security

### Authorization Enforcement
- Every protected API must enforce authorization on the server side
- Never rely on hiding frontend buttons as an authorization mechanism
- Use `withAuth`, `requireRole`, `requireScope`, `requireSme`, `requireSupplier`, `requireCustomer` guards from `@kora/auth`
- All API routes must validate the authenticated user's tenant context before querying data

### IDOR Prevention
- All API routes must filter queries by the authorized `smeId` from the authenticated session
- Never trust a frontend-provided `smeId` without checking membership and permissions
- Use `Scope.smeId` to filter queries — an admin can see across tenants, but regular users are scoped to their SME
- Customer and supplier IDs must also be validated against the authenticated user's scope

## Authentication Security

### Password Hashing
- Uses scrypt with parameters N=32768, r=8, p=1, keylen=64
- 16-byte per-password random salt, stored in hash string
- Passwords are trimmed and normalized (NFKC) before hashing
- Minimum 10 characters; maximum 200 characters
- Common passwords (e.g., "password", "12345678") are rejected
- `needsRehash()` detects stale hashes and triggers re-hash on next login

### Session Management
- Session tokens are verified via `verifySessionToken`
- Tokens carry `{userId, role, exp}` — deliberately minimal
- Role changes, deactivations and plan downgrades apply immediately (read fresh from DB)
- Session revocation is supported through user `isActive` flag
- Must-change-password flow clears `mustChangePassword` flag after successful sign-in

### Rate Limiting
- Implement rate limiting on authentication endpoints (login, password reset)
- Brute-force attack prevention: account lockout after consecutive failures
- Session fixation protection: rotate session cookie on login
- Do not expose whether an email exists in the system (generic "check email" response)

## XSS Prevention

### Input Validation
- All user inputs are validated before processing
- Use Zod or similar validation library for API route inputs
- Sanitize any data displayed in the UI
- Escape HTML entities in server-rendered content

### Content Security Policy
- Implement CSP headers that allow required integrations while preventing XSS
- Do not introduce restrictive CSP headers that break required integrations without testing
- CSP should restrict inline scripts and unsafe-inline where possible

## SSRF Prevention

### URL Validation
- Validate all user-provided URLs before making outbound requests
- Allowlist allowed domains for external integrations
- Reject localhost/private IP addresses in user-provided URLs
- Use server-side URL validation, not client-side

## Path Traversal Prevention

### File Uploads
- All file uploads are validated for MIME type and extension
- Uploaded files are stored outside the web root where possible
- Filenames are sanitized — no user-controlled paths
- Use allowlists for permitted file types

## Sensitive Data Exposure

### Logging
- Never log sensitive credentials, passwords, wallet keys, or personal information
- Redact sensitive data before including in log messages
- Use structured logging with appropriate log level filtering

### Environment Variables
- Never commit `.env` files or expose production secrets
- `NEXT_PUBLIC_` variables are only for genuinely public configuration
- Database credentials, API secrets, signing keys must never be `NEXT_PUBLIC_`
- All secrets must be stored in CI/CD secrets management or Render/Vercel dashboards