const PAID_STATUS = new Set([
  "paid",
  "settled",
  "completed",
  "closed",
  "reconciled",
]);

function statusLooksPaid(raw) {
  if (raw == null || raw === "") return false;
  return PAID_STATUS.has(String(raw).toLowerCase().trim());
}

/**
 * Detect whether an expense row from the API is treated as paid/settled.
 * Different backends use different keys; we accept several.
 */
export function isExpenseMarkedPaid(row) {
  if (!row || typeof row !== "object") return false;
  if (statusLooksPaid(row.status)) return true;
  if (row.settled === true || row.is_paid === true || row.paid === true) return true;
  if (row.settled === "true" || row.is_paid === "true") return true;
  if (row.settled_at != null && row.settled_at !== "") return true;
  if (row.paid_at != null && row.paid_at !== "") return true;
  return false;
}
