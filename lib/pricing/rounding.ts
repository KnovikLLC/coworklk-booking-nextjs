// House price style: nearest LKR 100, then ending in 99 (588 -> 599).
// Rounds in whole cents first so float noise (e.g. 3750 * 1.2) can't tip a tie.
export function increasedPrice(price: number, percent: number): number {
  const raised = Math.round(price * (100 + percent)) / 100;
  return Math.max(99, Math.round(raised / 100) * 100 - 1);
}
