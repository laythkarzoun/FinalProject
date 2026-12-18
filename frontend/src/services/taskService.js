import { apiRequest } from "./apiClient";

export async function listTasks({ search = "", status = "all", signal } = {}) {
  const params = new URLSearchParams();
  const trimmedSearch = search.trim();

  if (trimmedSearch) {
    params.set("search", trimmedSearch);
  }
  if (status && status !== "all") {
    params.set("status", status);
  } else {
    params.set("status", "all");
  }

  const query = params.toString();
  return apiRequest(`/api/tasks${query ? `?${query}` : ""}`, {
    method: "GET",
    signal
  });
}

export async function getTaskById(taskId, { signal } = {}) {
  return apiRequest(`/api/tasks/${encodeURIComponent(taskId)}`, {
    method: "GET",
    signal
  });
}

export async function createTask({
  title,
  course,
  due_date,
  description,
  status
}) {
  const payload = {
    title: title.trim(),
    course: course.trim(),
    due_date,
    description: description && description.trim() ? description.trim() : null,
    status: status || "pending"
  };

  return apiRequest("/api/tasks", {
    method: "POST",
    body: payload,
    requiresCsrf: true
  });
}

export async function updateTask(
  taskId,
  { title, course, due_date, description, status }
) {
  const payload = {
    title: title.trim(),
    course: course.trim(),
    due_date,
    description: description && description.trim() ? description.trim() : null,
    status
  };

  return apiRequest(`/api/tasks/${encodeURIComponent(taskId)}`, {
    method: "PUT",
    body: payload,
    requiresCsrf: true
  });
}

export async function updateTaskStatus(taskId, status) {
  return apiRequest(`/api/tasks/${encodeURIComponent(taskId)}/status`, {
    method: "PATCH",
    body: { status },
    requiresCsrf: true
  });
}

export async function deleteTask(taskId) {
  return apiRequest(`/api/tasks/${encodeURIComponent(taskId)}`, {
    method: "DELETE",
    requiresCsrf: true
  });
}
