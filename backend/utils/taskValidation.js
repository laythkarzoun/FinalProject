const ALLOWED_STATUSES = new Set(["pending", "completed"]);
const ALLOWED_FILTER_STATUSES = new Set(["all", "pending", "completed"]);
const FORBIDDEN_CLIENT_FIELDS = [
  "user_id",
  "owner_id",
  "id",
  "created_at",
  "updated_at"
];

const STRICT_POSITIVE_INT_REGEX = /^[1-9]\d*$/;
const DATE_YYYY_MM_DD_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const SINGLE_LINE_CONTROL_CHAR_REGEX = /[\x00-\x1F\x7F]/;
const MULTILINE_CONTROL_CHAR_REGEX = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/;

const MIN_TITLE_LENGTH = 1;
const MAX_TITLE_LENGTH = 150;
const MIN_COURSE_LENGTH = 1;
const MAX_COURSE_LENGTH = 100;
const MAX_DESCRIPTION_LENGTH = 2000;
const MAX_SEARCH_LENGTH = 150;
const MIN_YEAR = 1970;
const MAX_YEAR = 2100;

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function findForbiddenFields(body) {
  const found = [];
  for (const field of FORBIDDEN_CLIENT_FIELDS) {
    if (hasOwn(body, field)) {
      found.push(field);
    }
  }
  return found;
}

function parseTaskId(rawId) {
  if (typeof rawId !== "string" || !STRICT_POSITIVE_INT_REGEX.test(rawId)) {
    return null;
  }
  const parsed = Number(rawId);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

function isValidCalendarDate(value) {
  if (typeof value !== "string") {
    return false;
  }

  const match = DATE_YYYY_MM_DD_REGEX.exec(value);
  if (!match) {
    return false;
  }

  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);

  if (year < MIN_YEAR || year > MAX_YEAR || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function validateTitle(value, errors) {
  if (typeof value !== "string") {
    errors.push("Title is required and must be a string");
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length < MIN_TITLE_LENGTH || trimmed.length > MAX_TITLE_LENGTH) {
    errors.push(
      `Title must be between ${MIN_TITLE_LENGTH} and ${MAX_TITLE_LENGTH} characters`
    );
    return null;
  }
  if (SINGLE_LINE_CONTROL_CHAR_REGEX.test(trimmed)) {
    errors.push("Title contains invalid characters");
    return null;
  }
  return trimmed;
}

function validateCourse(value, errors) {
  if (typeof value !== "string") {
    errors.push("Course is required and must be a string");
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length < MIN_COURSE_LENGTH || trimmed.length > MAX_COURSE_LENGTH) {
    errors.push(
      `Course must be between ${MIN_COURSE_LENGTH} and ${MAX_COURSE_LENGTH} characters`
    );
    return null;
  }
  if (SINGLE_LINE_CONTROL_CHAR_REGEX.test(trimmed)) {
    errors.push("Course contains invalid characters");
    return null;
  }
  return trimmed;
}

function validateDescription(value, errors) {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== "string") {
    errors.push("Description must be a string or null");
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length > MAX_DESCRIPTION_LENGTH) {
    errors.push(
      `Description must not exceed ${MAX_DESCRIPTION_LENGTH} characters`
    );
    return null;
  }
  if (MULTILINE_CONTROL_CHAR_REGEX.test(trimmed)) {
    errors.push("Description contains invalid characters");
    return null;
  }
  return trimmed.length === 0 ? null : trimmed;
}

function validateDueDate(value, errors) {
  if (typeof value !== "string" || !isValidCalendarDate(value)) {
    errors.push("Due date must be a valid calendar date in YYYY-MM-DD format");
    return null;
  }
  return value;
}

function validateStatusValue(value, errors) {
  if (typeof value !== "string" || !ALLOWED_STATUSES.has(value)) {
    errors.push("Status must be either 'pending' or 'completed'");
    return null;
  }
  return value;
}

function validateCreateTaskInput(body) {
  if (!isPlainObject(body)) {
    return { valid: false, errors: ["Request body must be a JSON object"] };
  }

  const errors = [];
  const forbidden = findForbiddenFields(body);
  for (const field of forbidden) {
    errors.push(`Field '${field}' cannot be set by the client`);
  }

  const title = validateTitle(body.title, errors);
  const course = validateCourse(body.course, errors);
  const description = validateDescription(body.description, errors);
  const dueDate = validateDueDate(body.due_date, errors);

  let status = "pending";
  if (body.status !== undefined) {
    status = validateStatusValue(body.status, errors);
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      title,
      course,
      description,
      due_date: dueDate,
      status
    }
  };
}

function validateUpdateTaskInput(body) {
  if (!isPlainObject(body)) {
    return { valid: false, errors: ["Request body must be a JSON object"] };
  }

  const errors = [];
  const forbidden = findForbiddenFields(body);
  for (const field of forbidden) {
    errors.push(`Field '${field}' cannot be modified by the client`);
  }

  const updates = {};

  if (hasOwn(body, "title")) {
    updates.title = validateTitle(body.title, errors);
  }
  if (hasOwn(body, "course")) {
    updates.course = validateCourse(body.course, errors);
  }
  if (hasOwn(body, "description")) {
    updates.description = validateDescription(body.description, errors);
  }
  if (hasOwn(body, "due_date")) {
    updates.due_date = validateDueDate(body.due_date, errors);
  }
  if (hasOwn(body, "status")) {
    updates.status = validateStatusValue(body.status, errors);
  }

  if (Object.keys(updates).length === 0 && errors.length === 0) {
    errors.push(
      "At least one editable field (title, course, description, due_date, status) must be provided"
    );
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: updates
  };
}

function validateStatusUpdateInput(body) {
  if (!isPlainObject(body)) {
    return { valid: false, errors: ["Request body must be a JSON object"] };
  }

  const errors = [];
  const forbidden = findForbiddenFields(body);
  for (const field of forbidden) {
    errors.push(`Field '${field}' cannot be modified by the client`);
  }

  const status = validateStatusValue(body.status, errors);

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: { status }
  };
}

function validateTaskListQuery(query) {
  const errors = [];
  const safeQuery = query || {};

  let status = "all";
  if (safeQuery.status !== undefined && safeQuery.status !== "") {
    if (typeof safeQuery.status !== "string") {
      errors.push("Status filter must be a single string value");
    } else {
      const normalizedStatus = safeQuery.status.trim().toLowerCase();
      if (!ALLOWED_FILTER_STATUSES.has(normalizedStatus)) {
        errors.push(
          "Invalid status filter. Allowed values: all, pending, completed"
        );
      } else {
        status = normalizedStatus;
      }
    }
  }

  let search = "";
  if (safeQuery.search !== undefined && safeQuery.search !== "") {
    if (typeof safeQuery.search !== "string") {
      errors.push("Search query must be a single string value");
    } else {
      const trimmedSearch = safeQuery.search.trim();
      if (trimmedSearch.length > MAX_SEARCH_LENGTH) {
        errors.push(
          `Search query must not exceed ${MAX_SEARCH_LENGTH} characters`
        );
      } else if (SINGLE_LINE_CONTROL_CHAR_REGEX.test(trimmedSearch)) {
        errors.push("Search query contains invalid characters");
      } else {
        search = trimmedSearch;
      }
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      status,
      search
    }
  };
}

function escapeLikePattern(term) {
  return term.replace(/[\\%_]/g, "\\$&");
}

function getCurrentUtcDateString() {
  return new Date().toISOString().slice(0, 10);
}

function toPublicTask(row) {
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    user_id: row.user_id,
    title: row.title,
    course: row.course,
    description: row.description,
    due_date: row.due_date,
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

module.exports = {
  ALLOWED_STATUSES,
  ALLOWED_FILTER_STATUSES,
  parseTaskId,
  isValidCalendarDate,
  validateCreateTaskInput,
  validateUpdateTaskInput,
  validateStatusUpdateInput,
  validateTaskListQuery,
  escapeLikePattern,
  getCurrentUtcDateString,
  toPublicTask
};
