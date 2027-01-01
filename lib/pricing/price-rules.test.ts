import { describe, expect, it } from "vitest";
import { increasedPrice } from "@/lib/pricing/rounding";
import { splitDiscount } from "@/lib/pricing/split-discount";
import { computeBookingTotals } from "@/lib/bookings/pricing";

describe("increasedPrice", () => {
  it.each([
    [490, 599],
    [890, 1099],
    [3950, 4699],
    [4450, 5299],
    [1950, 2299],
    [16950, 20299],
    [3750, 4499],
  ])("raises %i by 20%% to %i", (from, to) => {
    expect(increasedPrice(from, 20)).toBe(to);
  });
});

describe("splitDiscount", () => {
  it.each([
    [500, [3950]],
    [1000, [490, 490, 490]],
    [999, [599, 1099, 4699]],
    [1470, [490, 490, 490]],
    [100.5, [490, 890]],
  ])("splits %d exactly and never beyond an item's price", (amount, bases) => {
    const shares = splitDiscount(amount, bases);
    expect(shares.reduce((a, b) => a + b, 0)).toBeCloseTo(amount, 6);
    shares.forEach((share, i) => {
      expect(share).toBeGreaterThanOrEqual(0);
      expect(share).toBeLessThanOrEqual(bases[i]);
    });
  });

  it("rejects more than the order is worth", () => {
    expect(() => splitDiscount(1000, [490])).toThrow(RangeError);
  });
});

describe("computeBookingTotals with a fixed discount", () => {
  it("keeps the exact amount and a whole-number percent", () => {
    expect(computeBookingTotals(3950, [{ unitPrice: 500, quantity: 1 }], 0, 500)).toEqual({
      base_amount: 3950,
      addons_amount: 500,
      discount_percent: 0,
      discount_amount: 500,
      total_amount: 3950,
    });
  });
});
