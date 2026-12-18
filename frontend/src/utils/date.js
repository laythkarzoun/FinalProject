const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

const SHORT_UTC_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC"
});

const LONG_UTC_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC"
});

const UTC_DATETIME_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "UTC"
});

export function getCurrentUtcDateString() {
  return new Date().toISOString().slice(0, 10);
}

export function formatUtcDate(dateStr, { long = false } = {}) {
  if (typeof dateStr !== "string") {
    return "—";
  }

  const match = DATE_ONLY_REGEX.exec(dateStr.trim());
  if (!match) {
    return dateStr;
  }

  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  return long
    ? LONG_UTC_DATE_FORMATTER.format(utcDate)
    : SHORT_UTC_DATE_FORMATTER.format(utcDate);
}

export function formatUtcTimestamp(timestampStr) {
  if (typeof timestampStr !== "string" || !timestampStr.trim()) {
    return "—";
  }

  const trimmed = timestampStr.trim();
  const isoCandidate = trimmed.includes("T")
    ? trimmed.endsWith("Z")
      ? trimmed
      : `${trimmed}Z`
    : `${trimmed.replace(" ", "T")}Z`;

  const parsed = new Date(isoCandidate);
  if (Number.isNaN(parsed.getTime())) {
    return trimmed;
  }

  return `${UTC_DATETIME_FORMATTER.format(parsed)} UTC`;
}

export function isTaskOverdue(dueDate, status, referenceDate = getCurrentUtcDateString()) {
  if (status === "completed" || typeof dueDate !== "string") {
    return false;
  }
  return dueDate < referenceDate;
}

export function isDueToday(dueDate, status, referenceDate = getCurrentUtcDateString()) {
  if (status === "completed" || typeof dueDate !== "string") {
    return false;
  }
  return dueDate === referenceDate;
}
