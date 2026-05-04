import { getApiBaseUrl } from "@/lib/env";
import { parseErrorPayload } from "@/lib/api/errors";

/** @typedef {"GET"|"POST"|"PATCH"|"DELETE"} HttpMethod */

/**
 * @typedef {object} RequestOptions
 * @property {HttpMethod} [method]
 * @property {Record<string, string|number|boolean|null|undefined>} [query]
 * @property {unknown} [body]
 * @property {boolean} [auth] When false, skip Authorization (public routes).
 * @property {AbortSignal} [signal]
 */

let getToken = () => null;
let onUnauthorized = null;

export function configureApiAuth(getTokenFn, on401) {
  getToken = getTokenFn;
  onUnauthorized = on401 ?? null;
}

function buildQueryString(query) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    params.set(key, String(value));
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

/**
 * @template T
 * @param {string} path
 * @param {RequestOptions} [options]
 * @returns {Promise<T>}
 */
export async function apiRequest(path, options = {}) {
  const {
    method = "GET",
    query,
    body,
    auth = true,
    signal,
  } = options;

  const base = getApiBaseUrl();
  const qs = query ? buildQueryString(query) : "";
  const url = `${base}${path.startsWith("/") ? path : `/${path}`}${qs}`;

  /** @type {Record<string, string>} */
  const headers = {
    Accept: "application/json",
  };

  const token = auth ? getToken() : null;
  if (auth && token) {
    headers.Authorization = `Bearer ${token}`;
  }

  /** @type {RequestInit} */
  const init = { method, headers, signal };

  if (method !== "GET" && method !== "HEAD" && body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }

  const res = await fetch(url, init);

  const text = await res.text();
  let json = undefined;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
  }

  if (res.status === 401 && auth) {
    onUnauthorized?.();
  }

  if (!res.ok) {
    throw parseErrorPayload(res.status, json);
  }

  return json === undefined ? {} : json;
}

/**
 * Same URL/auth as {@link apiRequest}, but sends a custom `Accept` header and returns the response body as text (e.g. CSV).
 */
export async function apiRequestText(path, options = {}) {
  const {
    method = "GET",
    query,
    auth = true,
    signal,
    accept = "text/csv",
  } = options;

  const base = getApiBaseUrl();
  const qs = query ? buildQueryString(query) : "";
  const url = `${base}${path.startsWith("/") ? path : `/${path}`}${qs}`;

  /** @type {Record<string, string>} */
  const headers = { Accept: accept };

  const token = auth ? getToken() : null;
  if (auth && token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, { method, headers, signal });
  const text = await res.text();

  if (res.status === 401 && auth) {
    onUnauthorized?.();
  }

  if (!res.ok) {
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
    throw parseErrorPayload(res.status, parsed);
  }

  return text;
}

/** GET /up — health check, no auth. */
export function getHealth() {
  return apiRequest("/up", { auth: false, method: "GET" });
}
