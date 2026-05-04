import { ApiError } from "@/lib/api/errors";

/**
 * Map Rails / ApiError fieldErrors onto react-hook-form `setError`.
 * Supports keys like `email` or `user.email`, and `base` → `root`.
 * @param {(field: string, opts: { type: string; message: string }) => void} setError
 * @param {Record<string, string[] | string>} [fieldErrors]
 */
export function applyFieldErrors(setError, fieldErrors) {
  if (!fieldErrors) return;
  for (const [rawKey, val] of Object.entries(fieldErrors)) {
    if (rawKey === "base" && Array.isArray(val)) {
      const message = val.filter(Boolean).join(" ");
      if (message) setError("root", { type: "server", message });
      continue;
    }
    const message = Array.isArray(val) ? val[0] : val;
    if (!message) continue;
    const key = rawKey.startsWith("user.")
      ? rawKey.slice(5)
      : rawKey.startsWith("expense.")
        ? rawKey.slice(8)
        : rawKey;
    setError(key, { type: "server", message });
  }
}

/** @param {unknown} err */
export function toastApiError(err, toast) {
  if (err instanceof ApiError) {
    toast.error(err.message);
    return;
  }
  toast.error("Something went wrong. Try again.");
}
