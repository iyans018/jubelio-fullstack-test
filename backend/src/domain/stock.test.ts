import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canApplyDelta, stockAfter } from './stock.js';

test('stock 5 allows -5 but not a second -5', () => {
  assert.equal(canApplyDelta(5, -5), true);
  assert.equal(canApplyDelta(0, -5), false);
});

test('stock-in is always allowed', () => {
  assert.equal(canApplyDelta(0, 10), true);
  assert.equal(stockAfter(0, 10), 10);
});

test('deleting an adjustment is rejected when it would go negative', () => {
  // stock 5 = +10 - 5; removing the +10 row leaves -5.
  assert.equal(canApplyDelta(5, -10), false);
  // removing the -5 row leaves 10.
  assert.equal(canApplyDelta(5, 5), true);
});

test('updates use the delta between old and new qty', () => {
  // stock 5, change qty -5 -> -7 => delta -2 => stock 3.
  assert.equal(canApplyDelta(5, -2), true);
  assert.equal(stockAfter(5, -2), 3);
  // change qty -5 -> -11 => delta -6 => stock -1.
  assert.equal(canApplyDelta(5, -6), false);
});
