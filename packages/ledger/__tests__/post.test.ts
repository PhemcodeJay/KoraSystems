import { describe, it } from "node:test";
import { strictEqual, ok, throws } from "node:assert";
import {
  money,
  sumLegs,
  assertBalanced,
  saleLegs,
  UnbalancedPostingError,
} from "../src/index.ts";
import { DIRECTION } from "../src/types.ts";

type Direction = (typeof DIRECTION)[keyof typeof DIRECTION];
const leg = (accountCode: string, direction: Direction, amount: number) => ({
  accountCode,
  direction,
  amount,
});

describe("money", () => {
  it("rounds to two decimals", () => {
    strictEqual(money(10), 10);
    strictEqual(money(10.555), 10.56);
    strictEqual(money(-3.14159), -3.14);
  });
});

describe("sumLegs", () => {
  it("sums debits and credits separately", () => {
    const { debits, credits } = sumLegs([
      leg("A", DIRECTION.DEBIT, 100),
      leg("B", DIRECTION.CREDIT, 60),
      leg("C", DIRECTION.CREDIT, 40),
    ]);
    strictEqual(debits, 100);
    strictEqual(credits, 100);
  });

  it("throws on non-positive amounts", () => {
    throws(() => sumLegs([leg("A", DIRECTION.DEBIT, 0)]));
    throws(() => sumLegs([leg("A", DIRECTION.DEBIT, -5)]));
  });
});

describe("assertBalanced", () => {
  it("accepts balanced legs", () => {
    assertBalanced("ref", [
      leg("A", DIRECTION.DEBIT, 50),
      leg("B", DIRECTION.CREDIT, 50),
    ]);
  });

  it("throws UnbalancedPostingError when unbalanced", () => {
    throws(
      () =>
        assertBalanced("ref", [
          leg("A", DIRECTION.DEBIT, 100),
          leg("B", DIRECTION.CREDIT, 30),
        ]),
      UnbalancedPostingError,
    );
  });
});

describe("saleLegs", () => {
  it("balances debits and credits, with optional platform fee", () => {
    for (const fee of [0, 5]) {
      const legs = saleLegs(100, fee);
      const { debits, credits } = sumLegs(legs);
      strictEqual(debits, credits);
      assertBalanced("sale", legs);
    }
  });
});
