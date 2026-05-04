import { apiRequest } from "@/lib/api/client";
import {
  extractArray,
  extractMemberLikeRows,
  normalizeSingleEntity,
} from "@/lib/api/normalize";
import { listMembers } from "@/api/membersApi";

export async function listGroups() {
  const json = await apiRequest("/groups", { method: "GET" });
  return extractArray(json, ["groups", "data"]);
}

/** GET /groups/:id — single group (or first element if API returns an array). */
export async function fetchGroup(id) {
  const json = await apiRequest(`/groups/${id}`, { method: "GET" });
  return normalizeSingleEntity(json, "group");
}

/**
 * POST /groups — body per API:
 * `{ group: { name, currency, description, settle_up_strategy } }` (all required strings).
 */
export async function createGroup(body) {
  const json = await apiRequest("/groups", { method: "POST", body });
  return normalizeSingleEntity(json, "group");
}

export async function updateGroup(id, body) {
  const json = await apiRequest(`/groups/${id}`, {
    method: "PATCH",
    body,
  });
  return normalizeSingleEntity(json, "group");
}

export async function deleteGroup(id) {
  await apiRequest(`/groups/${id}`, { method: "DELETE" });
}

/**
 * GET /groups/common — spec: optional query params; response may be empty body.
 */
export async function listCommonGroups(user1Id, user2Id) {
  const json = await apiRequest("/groups/common", {
    method: "GET",
    query: {
      user1_id: user1Id,
      user2_id: user2Id,
    },
  });
  if (json == null) return [];
  if (typeof json === "object" && !Array.isArray(json) && Object.keys(json).length === 0) {
    return [];
  }
  return extractArray(json, ["groups", "data"]);
}

/** POST /groups/:id/recalculate — optional; omit if not implemented server-side. */
export async function recalculateGroup(id) {
  return apiRequest(`/groups/${id}/recalculate`, { method: "POST" });
}

/**
 * GET /groups/:id/balances — member rows with balances.
 * Only sends `?simplified=true` when needed; some servers mis-handle `simplified=false`.
 * If the JSON shape is unexpected, falls back to GET /groups/:id/members.
 */
export async function fetchGroupBalances(groupId, simplified) {
  const query =
    simplified === true ? { simplified: "true" } : undefined;

  const json = await apiRequest(`/groups/${groupId}/balances`, {
    method: "GET",
    query,
  });

  let rows = extractMemberLikeRows(json);
  if (rows.length > 0) return rows;

  try {
    rows = await listMembers(groupId);
  } catch {
    rows = [];
  }
  return Array.isArray(rows) ? rows : [];
}
