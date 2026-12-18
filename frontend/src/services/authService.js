import {
  apiRequest,
  clearCsrfToken,
  setCsrfToken
} from "./apiClient";

let inFlightMePromise = null;

export async function getCurrentUser() {
  if (inFlightMePromise) {
    return inFlightMePromise;
  }

  inFlightMePromise = apiRequest("/api/auth/me", {
    method: "GET",
    notifyUnauthorized: false
  })
    .then((data) => {
      if (data?.csrfToken) {
        setCsrfToken(data.csrfToken);
      }
      return data;
    })
    .catch((err) => {
      if (err && err.status === 401) {
        clearCsrfToken();
      }
      throw err;
    })
    .finally(() => {
      inFlightMePromise = null;
    });

  return inFlightMePromise;
}

export async function registerUser({ name, email, password }) {
  return apiRequest("/api/auth/register", {
    method: "POST",
    body: { name, email, password },
    requiresCsrf: false,
    notifyUnauthorized: false
  });
}

export async function loginUser({ email, password }) {
  const data = await apiRequest("/api/auth/login", {
    method: "POST",
    body: { email, password },
    requiresCsrf: false,
    notifyUnauthorized: false
  });

  if (data?.csrfToken) {
    setCsrfToken(data.csrfToken);
  }

  return data;
}

export async function logoutUser() {
  // Ensure we have a valid CSRF token before sending POST /api/auth/logout
  try {
    const data = await apiRequest("/api/auth/logout", {
      method: "POST",
      requiresCsrf: true,
      notifyUnauthorized: false
    });
    clearCsrfToken();
    return data;
  } catch (err) {
    if (err && err.status === 401) {
      clearCsrfToken();
      return { success: true, alreadyLoggedOut: true };
    }
    throw err;
  }
}
