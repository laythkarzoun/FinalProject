import { apiRequest } from "./apiClient";

export async function getDashboardData({ signal } = {}) {
  return apiRequest("/api/dashboard", {
    method: "GET",
    signal
  });
}
