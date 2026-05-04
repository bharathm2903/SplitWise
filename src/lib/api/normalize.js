export function unwrapKey(data, key) {
  if (data && typeof data === "object" && key in data) {
    return data[key];
  }
  return undefined;
}

/** Accepts either a bare array or `{ [key]: T[] }` from Rails. */
export function asArray(data, key) {
  if (Array.isArray(data)) return data;
  if (key) {
    const inner = unwrapKey(data, key);
    if (Array.isArray(inner)) return inner;
  }
  return [];
}

/**
 * Prefer the first key that yields an array (including empty). Falls back to bare array root.
 */
export function extractArray(data, keys) {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") {
    for (const key of keys) {
      const inner = unwrapKey(data, key);
      if (Array.isArray(inner)) return inner;
    }
  }
  return [];
}

const MEMBER_LIKE_KEYS = [
  "members",
  "memberships",
  "member_balances",
  "group_members",
  "balances",
  "data",
  "edges",
  "results",
  "items",
  "rows",
  "records",
];

function looksLikeMemberRow(obj) {
  if (!obj || typeof obj !== "object") return false;
  const hasNestedUser =
    obj.user &&
    typeof obj.user === "object" &&
    obj.user.id != null;
  return (
    "user_id" in obj ||
    hasNestedUser ||
    "member_id" in obj ||
    ("id" in obj && ("role" in obj || "status" in obj))
  );
}

/**
 * Rails JSON varies a lot: root array, `{ members: [] }`, `{ group: { members } }`,
 * or a single object whose values are arrays of member-like rows.
 */
export function extractMemberLikeRows(data) {
  if (data == null) return [];
  if (Array.isArray(data)) return data;

  if (typeof data === "object") {
    let rows = extractArray(data, MEMBER_LIKE_KEYS);
    if (rows.length) return rows;

    const group = data.group;
    if (group && typeof group === "object") {
      rows = extractArray(group, MEMBER_LIKE_KEYS);
      if (rows.length) return rows;
    }

    const inner = data.data;
    if (inner && typeof inner === "object" && !Array.isArray(inner)) {
      rows = extractArray(inner, MEMBER_LIKE_KEYS);
      if (rows.length) return rows;
    }

    for (const v of Object.values(data)) {
      if (
        Array.isArray(v) &&
        v.length > 0 &&
        looksLikeMemberRow(v[0])
      ) {
        return v;
      }
    }
  }

  return [];
}

const EXPENSE_LIKE_KEYS = [
  "expenses",
  "data",
  "expense_records",
  "items",
  "records",
  "rows",
];

/** Kaminari / pagy / similar: list lives under an object, not directly on `expenses`. */
const PAGINATED_EXPENSE_LIST_KEYS = [
  "data",
  "records",
  "results",
  "items",
  "rows",
  "expenses",
];

function unwrapExpenseAttributes(obj) {
  if (obj && typeof obj === "object" && obj.attributes && typeof obj.attributes === "object") {
    return obj.attributes;
  }
  return obj;
}

function looksLikeExpenseRow(obj) {
  const o = unwrapExpenseAttributes(obj);
  if (!o || typeof o !== "object") return false;
  return (
    "amount" in o ||
    "title" in o ||
    "expense_date" in o ||
    "paid_by_id" in o
  );
}

/**
 * @param {unknown} value
 * @returns {unknown[] | null} Array of rows, empty array, or null if this is not an expense list.
 */
function expenseArrayFromWrapper(value) {
  if (value == null) return null;
  if (Array.isArray(value)) {
    if (value.length === 0) return [];
    return looksLikeExpenseRow(value[0]) ? value : null;
  }
  if (typeof value === "object") {
    for (const k of PAGINATED_EXPENSE_LIST_KEYS) {
      const inner = k in value ? value[k] : undefined;
      if (!Array.isArray(inner)) continue;
      if (inner.length === 0) return [];
      if (looksLikeExpenseRow(inner[0])) return inner;
    }
  }
  return null;
}

function normalizeExpenseRowForUi(row) {
  if (row && typeof row === "object" && row.attributes && typeof row.attributes === "object") {
    const id = row.id != null ? row.id : row.attributes.id;
    return { ...row.attributes, id };
  }
  return row;
}

function tryExtractExpensesFromContainer(obj) {
  if (!obj || typeof obj !== "object") return [];

  let rows = extractArray(obj, EXPENSE_LIKE_KEYS);
  if (rows.length) return rows.map(normalizeExpenseRowForUi);

  for (const key of EXPENSE_LIKE_KEYS) {
    const wrapped = unwrapKey(obj, key);
    const fromPaginated = expenseArrayFromWrapper(wrapped);
    if (fromPaginated != null) return fromPaginated.map(normalizeExpenseRowForUi);
  }

  return [];
}

/** Same idea as members: many Rails JSON shapes for expense collections. */
export function extractExpenseLikeRows(data) {
  if (data == null) return [];
  if (Array.isArray(data)) {
    if (data.length === 0) return [];
    return looksLikeExpenseRow(data[0])
      ? data.map(normalizeExpenseRowForUi)
      : [];
  }
  if (typeof data !== "object") return [];

  let rows = tryExtractExpensesFromContainer(data);
  if (rows.length) return rows;

  const group = data.group;
  if (group && typeof group === "object") {
    rows = tryExtractExpensesFromContainer(group);
    if (rows.length) return rows;
  }

  const inner = data.data;
  if (inner && typeof inner === "object" && !Array.isArray(inner)) {
    rows = tryExtractExpensesFromContainer(inner);
    if (rows.length) return rows;
  }

  for (const v of Object.values(data)) {
    if (Array.isArray(v) && v.length > 0 && looksLikeExpenseRow(v[0])) {
      return v.map(normalizeExpenseRowForUi);
    }
    if (v && typeof v === "object" && !Array.isArray(v)) {
      rows = tryExtractExpensesFromContainer(v);
      if (rows.length) return rows;
    }
  }

  return [];
}

const SETTLEMENT_LIKE_KEYS = ["settlements", "data", "records", "results", "items"];

function looksLikeSettlementRow(obj) {
  if (!obj || typeof obj !== "object") return false;
  return (
    "payer_id" in obj ||
    "receiver_id" in obj ||
    "amount" in obj ||
    "group_id" in obj
  );
}

/** Rails may return `{ settlements: [] }`, paginated wrappers, or JSON:API. */
export function extractSettlementLikeRows(data) {
  if (data == null) return [];
  if (Array.isArray(data)) {
    if (data.length === 0) return [];
    return looksLikeSettlementRow(data[0]) ? data : [];
  }
  if (typeof data !== "object") return [];

  let rows = extractArray(data, SETTLEMENT_LIKE_KEYS);
  if (rows.length) return rows;

  const wrapped = unwrapKey(data, "settlements");
  if (wrapped && typeof wrapped === "object" && !Array.isArray(wrapped)) {
    for (const k of ["data", "records", "results", "rows"]) {
      const inner = k in wrapped ? wrapped[k] : undefined;
      if (Array.isArray(inner) && (inner.length === 0 || looksLikeSettlementRow(inner[0]))) {
        return inner;
      }
    }
  }

  const group = data.group;
  if (group && typeof group === "object") {
    rows = extractArray(group, SETTLEMENT_LIKE_KEYS);
    if (rows.length) return rows;
  }

  for (const v of Object.values(data)) {
    if (
      Array.isArray(v) &&
      (v.length === 0 || (v.length > 0 && looksLikeSettlementRow(v[0])))
    ) {
      return v;
    }
  }

  return [];
}

export function asObject(data, key) {
  if (key) {
    const inner = unwrapKey(data, key);
    if (inner !== undefined) return inner;
  }
  return data;
}

/**
 * GET /groups/:id may return a single object or a one-element array per some API docs.
 */
export function normalizeSingleEntity(json, wrapperKey) {
  const raw =
    wrapperKey && json && typeof json === "object"
      ? (unwrapKey(json, wrapperKey) ?? json)
      : json;
  if (Array.isArray(raw)) {
    return raw[0] ?? null;
  }
  return raw ?? null;
}
