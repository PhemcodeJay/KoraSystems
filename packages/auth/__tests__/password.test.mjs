import { describe, it, expect } from "vitest";
import {
  hashPassword,
  verifyPassword,
  needsRehash,
  validatePasswordStrength,
} from "../src/password.ts";

describe("password hashing", () => {
  it("verifies a correct password and rejects wrong or missing inputs", async () => {
    const hash = await hashPassword("Sup3rSecretKora!");
    expect(await verifyPassword("Sup3rSecretKora!", hash)).toBe(true);
    expect(await verifyPassword("wrong-password", hash)).toBe(false);
    expect(await verifyPassword("Sup3rSecretKora!", null)).toBe(false);
    expect(await verifyPassword("Sup3rSecretKora!", undefined)).toBe(false);
    expect(await verifyPassword("", hash)).toBe(false);
  });

  it("salts each hash differently so identical passwords differ", async () => {
    const a = await hashPassword("Sup3rSecretKora!");
    const b = await hashPassword("Sup3rSecretKora!");
    expect(a).not.toBe(b);
    expect(await verifyPassword("Sup3rSecretKora!", a)).toBe(true);
    expect(await verifyPassword("Sup3rSecretKora!", b)).toBe(true);
  });

  it("flags stale hashes for rehash-on-login", () => {
    expect(needsRehash("scrypt$1024$8$1$salt$hash")).toBe(true); // N too low
    expect(needsRehash("argon2id$19$salt$hash")).toBe(false); // unknown algo
    expect(needsRehash(null)).toBe(false);
    expect(needsRehash(undefined)).toBe(false);
    expect(needsRehash("not-a-hash")).toBe(false);
  });

  it("enforces password strength rules", () => {
    expect(validatePasswordStrength("short")).toBe(
      "Password must be at least 10 characters long.",
    );
    expect(validatePasswordStrength("password12345")).toBe(
      "That password is too common. Choose something harder to guess.",
    );
    expect(validatePasswordStrength("a".repeat(201))).toBe(
      "Password must be under 200 characters.",
    );
    expect(validatePasswordStrength("Sup3rSecretKora!")).toBeNull();
  });
});
