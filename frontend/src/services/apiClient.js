const DEFAULT_API_BASE_URL = "http://localhost:3000";

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL
).replace(/\/+$/, "");

let memoryCsrfToken = null;
let unauthorizedListener = null;

export class ApiError extends Error {
  constructor({
    message,
    status = 0,
    errors = [],
    isNetworkError = false
  }) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = Array.isArray(errors) ? errors : [];
    this.isNetworkError = isNetworkError;
  }
}

export function setCsrfToken(token) {
  memoryCsrfToken = typeof token === "string" && token.trim() ? token.trim() : null;
}

export function clearCsrfToken() {
  memoryCsrfToken = null;
}

function readCsrfCookie() {
  if (typeof document === "undefined" || !document.cookie) {
    return null;
  }
  const cookies = document.cookie.split(";");
  for (const part of cookies) {
    const trimmed = part.trim();
    if (trimmed.startsWith("stm_csrf_token=")) {
      const value = trimmed.slice("stm_csrf_token=".length);
      return value ? decodeURIComponent(value) : null;
    }
  }
  return null;
}

export function getCsrfToken() {
  return memoryCsrfToken || readCsrfCookie();
}

export function setUnauthorizedListener(listener) {
  unauthorizedListener = typeof listener === "function" ? listener : null;
}

function getFriendlyStatusMessage(status, serverMessage) {
  if (status === 400 && serverMessage) return serverMessage;
  if (status === 401) {
    return serverMessage || "Your session has expired. Please sign in again.";
  }
  if (status === 403) {
    return (
      serverMessage ||
      "Request was blocked for security reasons. Please refresh and try again."
    );
  }
  if (status === 404) {
    return serverMessage || "The requested item could not be found.";
  }
  if (status === 409) {
    return serverMessage || "A conflicting record already exists.";
  }
  if (status === 429) {
    return (
      serverMessage ||
      "Too many requests. Please wait a moment and try again."
    );
  }
  if (status >= 500) {
    return "Something went wrong on the server. Please try again shortly.";
  }
  return serverMessage || "Unable to complete the request.";
}

export async function apiRequest(
  path,
  {
    method = "GET",
    body,
    signal,
    requiresCsrf = false,
    notifyUnauthorized = true
  } = {}
) {
  const upperMethod = method.toUpperCase();
  const headers = {
    Accept: "application/json"
  };

  let serializedBody;
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    serializedBody = JSON.stringify(body);
  }

  if (
    requiresCsrf &&
    upperMethod !== "GET" &&
    upperMethod !== "HEAD" &&
    upperMethod !== "OPTIONS"
  ) {
    const token = getCsrfToken();
    if (token) {
      headers["X-CSRF-Token"] = token;
    }
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: upperMethod,
      headers,
      body: serializedBody,
      credentials: "include",
      signal
    });
  } catch (err) {
    if (err && err.name === "AbortError") {
      throw err;
    }
    throw new ApiError({
      message:
        "Unable to reach the server. Please check your connection and try again.",
      status: 0,
      isNetworkError: true
    });
  }

  let data = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && notifyUnauthorized) {
      clearCsrfToken();
      if (unauthorizedListener) {
        unauthorizedListener();
      }
    }

    throw new ApiError({
      message: getFriendlyStatusMessage(response.status, data?.message),
      status: response.status,
      errors: Array.isArray(data?.errors) ? data.errors : []
    });
  }

  return data;
}
