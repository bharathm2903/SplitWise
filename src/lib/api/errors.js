export class ApiError extends Error {
  constructor(message, status, options = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = options.fieldErrors;
    this.rawBody = options.rawBody;
  }
}

function isRecord(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Rails-style `{ errors: { email: ["can't be blank"] } }` or `{ error: "..." }`. */
export function parseErrorPayload(status, body) {
  if (!isRecord(body)) {
    return new ApiError("Request failed", status, { rawBody: body });
  }

  const single = body["error"];
  if (typeof single === "string" && single.trim()) {
    return new ApiError(single, status, { rawBody: body });
  }

  const errors = body["errors"];
  if (isRecord(errors)) {
    const fieldErrors = {};
    for (const [k, v] of Object.entries(errors)) {
      if (Array.isArray(v) && v.every((x) => typeof x === "string")) {
        fieldErrors[k] = v;
      } else if (typeof v === "string") {
        fieldErrors[k] = v;
      }
    }
    const message =
      Object.keys(fieldErrors).length > 0
        ? "Validation failed"
        : "Request failed";
    return new ApiError(message, status, { fieldErrors, rawBody: body });
  }

  return new ApiError("Request failed", status, { rawBody: body });
}
