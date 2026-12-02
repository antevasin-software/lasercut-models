// Rounding and formatting that behave exactly like Python's round() and
// f"{x:.Nf}", so the port reproduces the prototype digit for digit.
//
// Both languages round the exact binary value of the number, so they only differ
// on exact ties (a value such as 0.125 that is exactly halfway). Python rounds
// those to the even neighbour; JavaScript's toFixed rounds them away from zero.
// Python also keeps the sign of negative zero ("-0.000"); toFixed drops it.

/** Same as Python's f"{x:.{digits}f}". */
export function pyFixed(x: number, digits: number): string {
  if (!Number.isFinite(x)) throw new Error(`cannot format ${x}`);
  const negative = x < 0 || Object.is(x, -0);
  const ax = Math.abs(x);
  let s = ax.toFixed(digits);
  // toFixed(100) gives the exact decimal value of every double in the range used here.
  const exact = ax.toFixed(100);
  const dot = exact.indexOf('.');
  const tail = exact.slice(dot + 1 + digits);
  if (/^50*$/.test(tail)) {
    // Exact tie: toFixed went up. Python goes to the even neighbour.
    const kept = exact.slice(0, dot + 1 + digits).replace(/\.$/, '');
    const lastDigit = Number(kept[kept.length - 1]);
    if (lastDigit % 2 === 0) s = kept;
  }
  return (negative ? '-' : '') + s;
}

/** Same as Python's round(x, digits) for a float. */
export function pyRound(x: number, digits: number): number {
  return Number(pyFixed(x, digits));
}
