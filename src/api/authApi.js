import { apiRequest } from "@/lib/api/client";
import { normalizeSingleEntity } from "@/lib/api/normalize";

export async function signup(body) {
  const json = await apiRequest("/signup", {
    method: "POST",
    auth: false,
    body,
  });
  return json && typeof json === "object" ? json : {};
}

export async function login(body) {
  const json = await apiRequest("/login", {
    method: "POST",
    auth: false,
    body,
  });
  return json && typeof json === "object" ? json : {};
}

/** GET /users/me — flat user object. */
export async function fetchMe() {
  const json = await apiRequest("/users/me", { method: "GET" });
  return normalizeSingleEntity(json, "user");
}
