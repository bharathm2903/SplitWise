/**
 * API origin without trailing slash.
 * Set `VITE_API_BASE_URL` in `.env` (see `.env.example`).
 * For Next.js, use the same value in `NEXT_PUBLIC_API_BASE_URL` there.
 */
export function getApiBaseUrl() {
  const raw = import.meta.env.VITE_API_BASE_URL ?? "";
  const trimmed = String(raw).replace(/\/$/, "");
  if (!trimmed) {
    console.warn(
      "VITE_API_BASE_URL is not set; defaulting to http://localhost:3000",
    );
    return "http://localhost:3000";
  }
  return trimmed;
}
