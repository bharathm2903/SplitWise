/**
 * Resolve a member/balance row to a numeric user id, or null.
 */
export function settlementRowUserId(row) {
  if (!row || typeof row !== "object") return null;
  if (row.user_id != null && Number.isFinite(Number(row.user_id)))
    return Number(row.user_id);
  if (row.user?.id != null && Number.isFinite(Number(row.user.id)))
    return Number(row.user.id);
  return null;
}

/**
 * Best-effort net balance from common API field names (positive = creditor, negative = debtor).
 */
export function settlementRowNet(row) {
  if (!row || typeof row !== "object") return 0;
  const keys = [
    "net_balance",
    "balance",
    "amount",
    "net",
    "owed_balance",
    "balance_due",
  ];
  for (const k of keys) {
    if (row[k] == null || row[k] === "") continue;
    const n = Number.parseFloat(String(row[k]).replace(/,/g, "").trim());
    if (Number.isFinite(n)) return n;
  }
  if (row.balance_cache != null && typeof row.balance_cache !== "object") {
    const n = Number.parseFloat(String(row.balance_cache).replace(/,/g, "").trim());
    if (Number.isFinite(n)) return n;
  }
  return 0;
}

/**
 * @param {object[]} rows
 * @returns {Record<number, number>} userId -> net (currency units)
 */
export function netsFromBalanceRows(rows) {
  /** @type {Record<number, number>} */
  const nets = {};
  for (const row of rows ?? []) {
    const uid = settlementRowUserId(row);
    if (uid == null || !Number.isFinite(uid)) continue;
    nets[uid] = (nets[uid] ?? 0) + settlementRowNet(row);
  }
  return nets;
}

/**
 * Greedy pairwise settlement lines (amounts as decimal strings with 2 places).
 * @param {Record<number, number>} userNets
 * @returns {{ payer_id: number; receiver_id: number; amount: string; status: string; payment_mode: string; notes: string }[]}
 */
export function suggestSettlementsFromNets(userNets) {
  const debtors = [];
  const creditors = [];
  for (const [uidStr, net] of Object.entries(userNets)) {
    const id = Number(uidStr);
    if (!Number.isFinite(id)) continue;
    const cents = Math.round(Number(net) * 100);
    if (cents < 0) debtors.push({ id, cents: -cents });
    else if (cents > 0) creditors.push({ id, cents });
  }
  debtors.sort((a, b) => b.cents - a.cents);
  creditors.sort((a, b) => b.cents - a.cents);

  const lines = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].cents, creditors[j].cents);
    if (pay > 0) {
      lines.push({
        payer_id: debtors[i].id,
        receiver_id: creditors[j].id,
        amount: (pay / 100).toFixed(2),
        status: "completed",
        payment_mode: "cash",
        notes: "Suggested from group balances",
      });
    }
    debtors[i].cents -= pay;
    creditors[j].cents -= pay;
    if (debtors[i].cents === 0) i += 1;
    if (creditors[j].cents === 0) j += 1;
  }
  return lines;
}
