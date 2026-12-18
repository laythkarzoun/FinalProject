export function getUserInitials(name) {
  if (typeof name !== "string" || !name.trim()) {
    return "ST";
  }

  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getFirstName(name) {
  if (typeof name !== "string" || !name.trim()) {
    return "Student";
  }
  return name.trim().split(/\s+/)[0];
}

export function formatCompletionRate(rate) {
  const num = Number(rate);
  if (!Number.isFinite(num) || num <= 0) {
    return "0%";
  }
  return Number.isInteger(num) ? `${num}%` : `${num.toFixed(1)}%`;
}
