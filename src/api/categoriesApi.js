import { apiRequest } from "@/lib/api/client";
import { extractArray, normalizeSingleEntity } from "@/lib/api/normalize";

export async function listCategories(groupId) {
  const json = await apiRequest("/categories", {
    method: "GET",
    query: groupId !== undefined ? { group_id: groupId } : undefined,
  });
  return extractArray(json, ["categories", "data"]);
}

/**
 * POST /categories — `{ category: { icon, name, group_id } }` all required.
 */
export async function createCategory(body) {
  const json = await apiRequest("/categories", {
    method: "POST",
    body,
  });
  if (Array.isArray(json)) {
    return json[0] ?? null;
  }
  return normalizeSingleEntity(json, "category");
}
