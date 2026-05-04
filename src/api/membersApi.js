import { apiRequest } from "@/lib/api/client";
import { extractArray, normalizeSingleEntity } from "@/lib/api/normalize";

/** GET /groups/:id/members — if your API omits this, use `fetchGroupBalances` instead. */
export async function listMembers(groupId) {
  const json = await apiRequest(`/groups/${groupId}/members`, {
    method: "GET",
  });
  return extractArray(json, ["members", "memberships", "data"]);
}

/**
 * POST /groups/:id/members — `{ user_id, role, status }` all required per API spec.
 */
export async function addMember(groupId, body) {
  const json = await apiRequest(`/groups/${groupId}/members`, {
    method: "POST",
    body,
  });
  if (Array.isArray(json)) {
    return json[0] ?? null;
  }
  const arr = extractArray(json, ["members", "memberships", "data"]);
  if (arr.length) return arr[0];
  return (
    normalizeSingleEntity(json, "membership") ??
    normalizeSingleEntity(json, "member")
  );
}

export async function removeMember(groupId, userId) {
  await apiRequest(`/groups/${groupId}/members/${userId}`, {
    method: "DELETE",
  });
}
