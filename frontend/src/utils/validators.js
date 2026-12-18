const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATE_YYYY_MM_DD_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidCalendarDate(value) {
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
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function validateLoginForm({ email, password }) {
  const fieldErrors = {};
  const trimmedEmail = (email || "").trim();

  if (!trimmedEmail) {
    fieldErrors.email = "Email address is required.";
  } else if (!EMAIL_REGEX.test(trimmedEmail)) {
    fieldErrors.email = "Please enter a valid email address.";
  }

  if (!password) {
    fieldErrors.password = "Password is required.";
  }

  return fieldErrors;
}

export function validateRegisterForm({ name, email, password, confirmPassword }) {
  const fieldErrors = {};
  const trimmedName = (name || "").trim();
  const trimmedEmail = (email || "").trim();

  if (!trimmedName) {
    fieldErrors.name = "Full name is required.";
  } else if (trimmedName.length < 2 || trimmedName.length > 100) {
    fieldErrors.name = "Full name must be between 2 and 100 characters.";
  }

  if (!trimmedEmail) {
    fieldErrors.email = "Email address is required.";
  } else if (!EMAIL_REGEX.test(trimmedEmail)) {
    fieldErrors.email = "Please enter a valid email address.";
  }

  if (!password) {
    fieldErrors.password = "Password is required.";
  } else if (password.length < 8) {
    fieldErrors.password = "Password must be at least 8 characters long.";
  } else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    fieldErrors.password =
      "Password must include at least one letter and one number.";
  }

  if (!confirmPassword) {
    fieldErrors.confirmPassword = "Please confirm your password.";
  } else if (password !== confirmPassword) {
    fieldErrors.confirmPassword = "Passwords do not match.";
  }

  return fieldErrors;
}

export function validateTaskForm({ title, course, due_date, description, status }) {
  const fieldErrors = {};
  const trimmedTitle = (title || "").trim();
  const trimmedCourse = (course || "").trim();
  const trimmedDescription = (description || "").trim();

  if (!trimmedTitle) {
    fieldErrors.title = "Task title is required.";
  } else if (trimmedTitle.length > 150) {
    fieldErrors.title = "Task title must not exceed 150 characters.";
  }

  if (!trimmedCourse) {
    fieldErrors.course = "Course name or code is required.";
  } else if (trimmedCourse.length > 100) {
    fieldErrors.course = "Course must not exceed 100 characters.";
  }

  if (!due_date) {
    fieldErrors.due_date = "Due date is required.";
  } else if (!isValidCalendarDate(due_date)) {
    fieldErrors.due_date = "Please select a valid date (YYYY-MM-DD).";
  }

  if (trimmedDescription.length > 2000) {
    fieldErrors.description = "Description must not exceed 2000 characters.";
  }

  if (status && status !== "pending" && status !== "completed") {
    fieldErrors.status = "Status must be pending or completed.";
  }

  return fieldErrors;
}
