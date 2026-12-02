import { describe, expect, it } from 'vitest';
import { pyFixed, pyRound } from '../../src/core/num.ts';

// Expected values are what Python 3 prints for the same input.
describe('pyFixed matches Python formatting', () => {
  it.each([
    [0.125, 2, '0.12'],      // exact tie: Python rounds to even
    [0.375, 2, '0.38'],
    [2.5, 0, '2'],
    [3.5, 0, '4'],
    [0.0625, 3, '0.062'],
    [1.005, 2, '1.00'],      // not a tie: 1.005 is stored just below
    [-0.0001, 3, '-0.000'],
    [-0, 3, '-0.000'],
    [-1.25, 1, '-1.2'],
    [232.9315, 3, '232.931'],
  ])('%d to %d places is %s', (x, d, want) => {
    expect(pyFixed(x, d)).toBe(want);
  });

  it('pyRound', () => {
    expect(pyRound(150 * 1.1, 1)).toBe(165);
    expect(pyRound(41.25, 1)).toBe(41.2);
  });
});
