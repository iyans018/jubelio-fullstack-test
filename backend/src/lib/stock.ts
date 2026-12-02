/**
 * Pure stock rules — no database, no HTTP, no side effects.
 * Keeping this pure makes the "stock never below 0" rule unit-testable.
 */

/** Whether applying `delta` to `stock` keeps the invariant `stock >= 0`. */
export function canApplyDelta(stock: number, delta: number): boolean {
  return Number.isFinite(stock) && Number.isFinite(delta) && stock + delta >= 0;
}

/** Resulting stock after applying a signed delta (qty in / qty out). */
export function stockAfter(stock: number, delta: number): number {
  return stock + delta;
}
