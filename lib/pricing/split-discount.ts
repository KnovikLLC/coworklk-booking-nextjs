// Splits a fixed LKR discount across order items in proportion to their base
// prices. Works from running totals, so the shares always add up to exactly
// the approved amount and no item is discounted below zero.
export function splitDiscount(amount: number, baseAmounts: number[]): number[] {
  const total = baseAmounts.reduce((sum, b) => sum + b, 0);
  if (amount > total) throw new RangeError("Discount exceeds the order's base total");

  const unit = Number.isInteger(amount) && baseAmounts.every(Number.isInteger) ? 1 : 100;
  const target = Math.round(amount * unit);
  let runningBase = 0;
  let given = 0;
  return baseAmounts.map((base) => {
    runningBase += base;
    const upTo = total > 0 ? Math.round((target * runningBase) / total) : 0;
    const share = upTo - given;
    given = upTo;
    return share / unit;
  });
}
