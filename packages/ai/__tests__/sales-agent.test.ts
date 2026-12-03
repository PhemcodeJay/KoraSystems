import { describe, it } from "node:test";
import { strictEqual, ok } from "node:assert";
import { forecastDemand, scoreCredit } from "../src/commerce.ts";
import { heuristicScore, creditTier } from "../src/index.ts";

describe("forecastDemand", () => {
  it("returns LOW confidence with no history", () => {
    const out = forecastDemand([], 10, 5, new Date("2026-01-01"));
    strictEqual(out.averageDailyDemand, 0);
    strictEqual(out.daysUntilStockout, null);
    strictEqual(out.confidence, "LOW");
    strictEqual(out.recommendedOrder, 0);
  });

  it("estimates demand from history", () => {
    const base = new Date("2026-01-01");
    const obs = [];
    for (let i = 0; i < 40; i++) {
      const d = new Date(base);
      d.setUTCDate(d.getUTCDate() + i);
      obs.push({ date: d, quantity: 5 });
    }
    const out = forecastDemand(obs, 10, 5, new Date("2026-02-10"));
    ok(out.averageDailyDemand > 0);
    strictEqual(out.confidence, "MEDIUM");
    ok(out.recommendedOrder >= 0);
  });
});

describe("heuristicScore", () => {
  it("scores a complete lead higher than an empty one", () => {
    const complete = heuristicScore({
      company: "Acme Ltd",
      contactName: "Sam Otieno",
      role: "Owner",
      email: "sam@acme.co.ke",
      phone: "0712345678",
      city: "Nairobi",
      source: "INBOUND",
      notes: "wants a demo",
    });
    const empty = heuristicScore({ company: "Ghost Co" });
    ok(complete.score > empty.score);
    strictEqual(complete.engine, "heuristic");
    ok(complete.score >= 0 && complete.score <= 100);
  });
});

describe("creditTier", () => {
  it("classifies scores against the threshold", () => {
    strictEqual(creditTier(800, 700).tier, "auto-approve");
    strictEqual(creditTier(660, 700).tier, "manual-review");
    strictEqual(creditTier(200, 700).tier, "reject");
  });
});

describe("scoreCredit", () => {
  it("produces a 120-940 score with a risk band", () => {
    const result = scoreCredit([
      { name: "sales", weight: 1, score: 80, note: "x" },
      { name: "growth", weight: 2, score: 60, note: "y" },
    ]);
    ok(result.score >= 120 && result.score <= 940);
    ok(["LOW", "MEDIUM", "HIGH", "VERY_HIGH"].includes(result.risk));
    strictEqual(result.factors.length, 2);
  });
});
