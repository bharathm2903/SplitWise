import { apiRequest } from "@/lib/api/client";
import { asObject, extractArray, extractSettlementLikeRows } from "@/lib/api/normalize";

/**
 * @param {number} [groupId] — omit to list all (if API allows).
 */
export async function listSettlements(groupId) {
  const json = await apiRequest("/settlements", {
    method: "GET",
    query:
      groupId !== undefined && groupId !== null
        ? { group_id: groupId }
        : undefined,
  });
  const rows = extractSettlementLikeRows(json);
  return rows.length ? rows : extractArray(json, ["settlements", "data"]);
}

/**
 * One pairwise line. Body shape: `{ settlement: { group_id, payer_id, receiver_id, amount, ... } }`.
 */
export async function createSettlement(body) {
  const json = await apiRequest("/settlements", { method: "POST", body });
  return asObject(json, "settlement") ?? asObject(json);
}

/**
 * Several lines in one request: `{ group_id, settlements: [{ payer_id, receiver_id, amount, ... }] }`.
 */
export async function createBatchSettlements(body) {
  const json = await apiRequest("/settlements/batch", { method: "POST", body });
  return json;
}

/**
 * Scoped to one expense (group comes from expense). Body: `{ settlement: { payer_id, receiver_id, amount, ... } }`.
 * Per API: `POST /expenses/:id/settlement`.
 */
export async function createExpenseSettlement(expenseId, body) {
  const json = await apiRequest(`/expenses/${expenseId}/settlement`, {
    method: "POST",
    body,
  });
  return asObject(json, "settlement") ?? asObject(json);
}

export async function deleteSettlement(settlementId) {
  await apiRequest(`/settlements/${settlementId}`, { method: "DELETE" });
}
