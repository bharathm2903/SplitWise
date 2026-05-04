import { apiRequest } from "@/lib/api/client";
import {
  EXPENSE_STATUS_WHEN_PAID,
  EXPENSE_STATUS_WHEN_UNPAID,
} from "@/constants/domain";
import {
  extractArray,
  extractExpenseLikeRows,
  normalizeSingleEntity,
} from "@/lib/api/normalize";

/**
 * @param {object} [filters]
 * @param {number} [filters.group_id]
 * @param {number} [filters.category_id]
 * @param {number} [filters.paid_by]
 * @param {number} [filters.participant_id]
 * @param {string} [filters.start_date]
 * @param {string} [filters.end_date]
 */
export async function listExpenses(filters = {}) {
  const json = await apiRequest("/expenses", {
    method: "GET",
    query: filters,
  });
  const rows = extractExpenseLikeRows(json);
  return rows.length ? rows : extractArray(json, ["expenses", "data"]);
}

/**
 * GET /groups/:group_id/expenses — index only (no GET /groups/.../expenses/:id).
 */
export async function listGroupExpenses(groupId, filters = {}) {
  const json = await apiRequest(`/groups/${groupId}/expenses`, {
    method: "GET",
    query: filters,
  });
  const rows = extractExpenseLikeRows(json);
  return rows.length ? rows : extractArray(json, ["expenses", "data"]);
}

/** GET /expenses/:id — single expense (flat route). */
export async function fetchExpense(id) {
  const json = await apiRequest(`/expenses/${id}`, { method: "GET" });
  return normalizeSingleEntity(json, "expense");
}

/**
 * POST /expenses — body `{ expense: { group_id, splits: [...], ... } }` (splits live inside `expense`).
 */
export async function createExpense(expensePayload) {
  const raw = expensePayload.expense ?? expensePayload;
  const splits = Array.isArray(raw.splits) ? raw.splits : [];
  const { splits: _drop, ...rest } = raw;
  const amountStr = String(rest.amount ?? "").trim();
  const totalSplits =
    rest.total_splits != null && String(rest.total_splits).length > 0
      ? String(rest.total_splits)
      : amountStr;

  const expense = {
    ...rest,
    amount: amountStr,
    total_splits: totalSplits,
    splits,
  };

  const json = await apiRequest("/expenses", {
    method: "POST",
    body: { expense },
  });
  if (Array.isArray(json)) {
    return json[0] ?? null;
  }
  return normalizeSingleEntity(json, "expense");
}

/**
 * PATCH /expenses/:id — partial update (e.g. amount, splits, settled).
 */
export async function updateExpense(id, expensePartial) {
  const body =
    expensePartial.expense != null
      ? { expense: expensePartial.expense }
      : { expense: expensePartial };
  const json = await apiRequest(`/expenses/${id}`, {
    method: "PATCH",
    body,
  });
  if (Array.isArray(json)) {
    return json[0] ?? null;
  }
  return normalizeSingleEntity(json, "expense");
}

/**
 * Mark expense paid/unpaid via PATCH `expense.status` (see `EXPENSE_STATUS_*` in domain.js).
 */
export async function markExpensePaid(id, paid = true) {
  return updateExpense(id, {
    expense: {
      status: paid ? EXPENSE_STATUS_WHEN_PAID : EXPENSE_STATUS_WHEN_UNPAID,
    },
  });
}

/** DELETE /expenses/:id */
export async function deleteExpense(id) {
  await apiRequest(`/expenses/${id}`, { method: "DELETE" });
}
