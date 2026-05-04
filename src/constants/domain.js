/** ISO 4217 — adjust if your Rails enum differs. */
export const CURRENCY_CODES = [
  "USD",
  "EUR",
  "GBP",
  "INR",
  "CAD",
  "AUD",
  "JPY",
  "CHF",
  "SGD",
  "NZD",
];

/** Match your Rails `settle_up_strategy` enum values if these fail validation. */
export const SETTLE_UP_STRATEGIES = [
  { value: "simplified_debts", label: "Simplified debts" },
  { value: "full_debts", label: "Full balances" },
];

export const DEFAULT_MEMBER_ROLE = "member";
export const DEFAULT_MEMBER_STATUS = "active";

/**
 * Match Rails `split_type` / enum on expenses — pick the value your API expects.
 * Common variants included; remove ones your server rejects.
 */
export const SPLIT_TYPES = [
  { value: "equal", label: "Equal" },
  { value: "equal_split", label: "Equal split" },
  { value: "exact", label: "Exact amounts" },
  { value: "exact_amounts", label: "Exact amounts (alt)" },
  { value: "percentage", label: "Percentage" },
];

export const DEFAULT_CATEGORY_ICON = "receipt";

/**
 * `PATCH /expenses/:id` — `expense.status` values for mark paid / unpaid.
 * Match your Rails enum strings if these fail validation.
 */
export const EXPENSE_STATUS_WHEN_PAID = "paid";
export const EXPENSE_STATUS_WHEN_UNPAID = "pending";
