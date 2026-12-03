import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const app = join(root, "apps", "platform");

/** Placeholder secrets that must never reach production */
const FORBIDDEN_SESSION_SECRETS = new Set([
  "change-me-to-a-long-random-string",
  "changeme",
  "secret",
  "kora",
  "dev",
  "demo",
]);

const FORBIDDEN_JWT_SECRETS = new Set([
  "change-me-to-a-long-random-string",
  "changeme",
  "secret",
  "kora",
  "dev",
  "demo",
]);

/**
 * Validate production configuration.
 * Throws if any guard fails — this must run before the app binds its port.
 */
export function validateProductionConfig(): void {
  const env = process.env.NODE_ENV || "development";
  if (env !== "production") return;

  // 1. SESSION_SECRET: reject placeholders and short values
  const sessionSecret = process.env.SESSION_SECRET ?? "";
  const sessionSecretLower = sessionSecret.trim().toLowerCase();
  if (
    FORBIDDEN_SESSION_SECRETS.has(sessionSecretLower) ||
    sessionSecret.trim().length < 32
  ) {
    throw new Error(
      `SESSION_SECRET is still a placeholder or too short (minimum 32 chars). ` +
        `Generate one with \`openssl rand -base64 48\` and set it in .env. ` +
        `Every role check in this platform depends on this value being secret.`,
    );
  }

  // 2. JWT_SECRET: reject placeholders and short values
  const jwtSecret = process.env.JWT_SECRET ?? "";
  const jwtSecretLower = jwtSecret.trim().toLowerCase();
  if (
    FORBIDDEN_JWT_SECRETS.has(jwtSecretLower) ||
    jwtSecret.trim().length < 32
  ) {
    throw new Error(
      `JWT_SECRET is still a placeholder or too short (minimum 32 chars). ` +
        `Generate one with \`openssl rand -base64 48\` and set it in .env.`,
    );
  }

  // 3. KORA_DEMO_PASSWORD must not be set without KORA_ALLOW_DEMO_LOGIN=true
  const demoPassword = process.env.KORA_DEMO_PASSWORD ?? "";
  const allowDemoLogin = process.env.KORA_ALLOW_DEMO_LOGIN ?? "";
  if (demoPassword && allowDemoLogin !== "true") {
    throw new Error(
      `KORA_DEMO_PASSWORD is set in production without KORA_ALLOW_DEMO_LOGIN=true. ` +
        `Remove KORA_DEMO_PASSWORD entirely for go-live, or set ` +
        `KORA_ALLOW_DEMO_LOGIN=true if using the demo seed intentionally.`,
    );
  }

  // 4. NEXT_PUBLIC_APP_URL must not contain localhost or use http://
  const nextPublicAppUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  if (
    nextPublicAppUrl.includes("localhost") ||
    nextPublicAppUrl.startsWith("http://")
  ) {
    throw new Error(
      `NEXT_PUBLIC_APP_URL must point at a production domain (no localhost, no http://). ` +
        `Set NEXT_PUBLIC_APP_URL to https://your-production-domain.com`,
    );
  }

  // 5. DATABASE_URL must have sslmode=require
  const databaseUrl = process.env.DATABASE_URL ?? "";
  if (!databaseUrl.includes("sslmode=require")) {
    throw new Error(
      `DATABASE_URL must use TLS (sslmode=require). ` +
        `Set DATABASE_URL with sslmode=require in .env.`,
    );
  }

  // 6. DISBURSEMENT_PROVIDER must be simulated unless KORA_ALLOW_LIVE_DISBURSEMENT=true
  const disbursementProvider = process.env.DISBURSEMENT_PROVIDER ?? "";
  const allowLiveDisbursement = process.env.KORA_ALLOW_LIVE_DISBURSEMENT ?? "";
  if (
    disbursementProvider !== "simulated" &&
    allowLiveDisbursement !== "true"
  ) {
    throw new Error(
      `DISBURSEMENT_PROVIDER is set to "${disbursementProvider}" in production. ` +
        `It must be "simulated" unless KORA_ALLOW_LIVE_DISBURSEMENT=true is set, ` +
        `which requires a licensed Kenyan disbursement partner (CBK digital-credit perimeter). ` +
        `Set DISBURSEMENT_PROVIDER=simulated and ensure no live credentials are active.`,
    );
  }

  // 7. MPESA_C2B_VERIFY_SIGNATURES=true requires MPESA_C2B_SECRET or MPESA_PASSKEY
  const verifySignatures = process.env.MPESA_C2B_VERIFY_SIGNATURES ?? "false";
  if (verifySignatures === "true") {
    const c2bSecret = process.env.MPESA_C2B_SECRET ?? "";
    const passkey = process.env.MPESA_PASSKEY ?? "";
    if (!c2bSecret && !passkey) {
      throw new Error(
        `MPESA_C2B_VERIFY_SIGNATURES=true but neither MPESA_C2B_SECRET nor MPESA_PASSKEY is set. ` +
          `Configure Daraja credentials or set MPESA_C2B_VERIFY_SIGNATURES=false for sandbox mode.`,
      );
    }
  }
}

/**
 * Auto-run validator on import when NODE_ENV=production.
 * This file is imported at the top of packages/auth/src/index.ts
 * so the process fails fast before any routes handle requests.
 */
validateProductionConfig();