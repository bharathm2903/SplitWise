/**
 * Normalizes signup/login JSON: flat `{ id, name, email, api_token, ... }`
 * or nested `{ api_token, user: {...} }`.
 */
export function mapAuthResponse(data) {
  if (!data || typeof data !== "object") {
    return { api_token: null, user: null };
  }
  const token = data.api_token;
  if (typeof token !== "string" || !token) {
    return { api_token: null, user: null };
  }
  if (data.user && typeof data.user === "object") {
    return { api_token: token, user: data.user };
  }
  if (data.id != null && data.name != null && data.email != null) {
    return {
      api_token: token,
      user: {
        id: data.id,
        name: data.name,
        email: data.email,
        created_at: data.created_at,
        updated_at: data.updated_at,
      },
    };
  }
  return { api_token: token, user: null };
}
