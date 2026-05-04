import { apiRequest } from "@/lib/api/client";
import { extractArray, normalizeSingleEntity } from "@/lib/api/normalize";

/** GET /users/:id — user profile. */
export async function fetchUser(id) {
  const json = await apiRequest(`/users/${id}`, { method: "GET" });
  return normalizeSingleEntity(json, "user");
}

/** Optional: cross-group balances if your API exposes this route. */
export async function fetchUserBalances(userId) {
  const json = await apiRequest(`/users/${userId}/balances`, {
    method: "GET",
  });
  return extractArray(json, ["balances", "data", "edges"]);
}
