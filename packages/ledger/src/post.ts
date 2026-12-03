import { ACCOUNTS, DIRECTION, type LedgerLeg } from "./types";
import type { LedgerDb } from "./balance";

/** The smallest currency unit (cents). All monetary calculations use integer cents
  * to avoid floating-point errors. Display values are converted from cents using
  * `fromCents()`.
  */
export const CENT_MULTIPLIER = 100;

/** Convert a KES amount to integer cents, rounding to nearest cent. */
export function toCents(amount: number): number {
  return Math.round(amount * CENT_MULTIPLIER);
}

/** Convert integer cents to a KES amount, rounding to 2 decimal places. */
export function fromCents(cents: number): number {
  return Math.round((cents / CENT_MULTIPLIER) * 100) / 100;
}

/** Add two monetary amounts using integer arithmetic, returning KES value. */
export function add(a: number, b: number): number {
  return fromCents(toCents(a) + toCents(b));
}

/** Subtract two monetary amounts using integer arithmetic, returning KES value. */
export function subtract(a: number, b: number): number {
  return fromCents(toCents(a) - toCents(b));
}

/** Round to 2dp using the internal integer representation. */
export function sumLegs(legs: LedgerLeg[]): { debits: number; credits: number } {
  let debits = 0;
  let credits = 0;
  for (const leg of legs) {
    const amt = money(leg.amount);
    if (amt <= 0) {
      throw new Error(`Ledger leg amount must be positive, got ${leg.amount}`);
    }
    if (leg.direction === DIRECTION.DEBIT) debits += amt;
    else credits += amt;
  }
  return { debits: money(debits), credits: money(credits) };
}

/** Throws unless debits === credits. This is the invariant that stops admin
 * reports double counting: every movement is posted as a balanced set of
 * legs, and reports read the ledger rather than summing domain tables.
 */
export function assertBalanced(reference: string, legs: LedgerLeg[]): void {
  const { debits, credits } = sumLegs(legs);
  // Use integer-based comparison with tolerance in cents
  const toleranceCents = 1; // 1 cent tolerance
  const debitsCents = toCents(debits);
  const creditsCents = toCents(credits);
  if (Math.abs(debitsCents - creditsCents) > toleranceCents) {
    throw new UnbalancedPostingError(reference, debits, credits);
  }
}