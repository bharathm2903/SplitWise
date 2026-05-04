/**
 * Build equal splits in dollars/currency units as strings with 2 decimals; sums exactly to `amount`.
 * @param {string|number} amount
 * @param {number[]} userIds
 */
export function buildEqualSplitRows(amount, userIds) {
  const totalCents = Math.round(Number.parseFloat(String(amount)) * 100);
  const n = userIds.length;
  if (!Number.isFinite(totalCents) || n === 0) return [];
  const base = Math.floor(totalCents / n);
  const remainder = totalCents - base * n;
  return userIds.map((user_id, i) => {
    const cents = base + (i < remainder ? 1 : 0);
    return {
      user_id,
      amount: (cents / 100).toFixed(2),
    };
  });
}

/**
 * Largest-remainder allocation: percents sum to 100, amounts in cents sum to total.
 * @param {string|number} totalAmount
 * @param {{ user_id: number, percent: number }[]} rows
 * @returns {{ user_id: number, amount: string }[]}
 */
export function buildSplitsFromPercents(totalAmount, rows) {
  const totalCents = Math.round(Number.parseFloat(String(totalAmount)) * 100);
  if (!Number.isFinite(totalCents) || totalCents <= 0 || !rows.length) return [];

  const sumPct = rows.reduce((a, r) => a + r.percent, 0);
  if (Math.abs(sumPct - 100) > 0.02) {
    const err = new Error("PERCENT_SUM_MISMATCH");
    err.sumPercent = sumPct;
    throw err;
  }

  const ideal = rows.map((r) => ({
    user_id: r.user_id,
    ideal: (totalCents * r.percent) / 100,
  }));
  const floored = ideal.map((s, i) => ({
    user_id: s.user_id,
    cents: Math.floor(s.ideal),
    frac: s.ideal - Math.floor(s.ideal),
    i,
  }));
  let assigned = floored.reduce((acc, f) => acc + f.cents, 0);
  let remainder = totalCents - assigned;
  const order = floored
    .map((_, idx) => idx)
    .sort((a, b) => floored[b].frac - floored[a].frac);
  const centsArr = floored.map((f) => f.cents);
  const n = rows.length;
  for (let r = 0; r < remainder; r++) {
    centsArr[order[r % n]] += 1;
  }
  return rows.map((row, idx) => ({
    user_id: row.user_id,
    amount: (centsArr[idx] / 100).toFixed(2),
  }));
}

