const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CONTROL_CHAR_REGEX = /[\x00-\x1F\x7F]/;

const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 254;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72; // bcryptjs truncates beyond 72 UTF-8 bytes

function isPlainObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

function isValidEmailFormat(email) {
  if (email.length === 0 || email.length > MAX_EMAIL_LENGTH) {
    return false;
  }
  if (CONTROL_CHAR_REGEX.test(email) || email.includes("..")) {
    return false;
  }
  return EMAIL_REGEX.test(email);
}

function validateRegisterInput(body) {
  const errors = [];

  if (!isPlainObject(body)) {
    return { valid: false, errors: ["Request body must be a JSON object"] };
  }

  const { name, email, password } = body;

  let normalizedName = "";
  if (typeof name !== "string") {
    errors.push("Name is required and must be a string");
  } else {
    normalizedName = name.trim();
    if (normalizedName.length < MIN_NAME_LENGTH || normalizedName.length > MAX_NAME_LENGTH) {
      errors.push(
        `Name must be between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} characters`
      );
    } else if (CONTROL_CHAR_REGEX.test(normalizedName)) {
      errors.push("Name contains invalid characters");
    }
  }

  let normalizedEmail = "";
  if (typeof email !== "string") {
    errors.push("Email is required and must be a string");
  } else {
    normalizedEmail = normalizeEmail(email);
    if (!isValidEmailFormat(normalizedEmail)) {
      errors.push("Please provide a valid email address");
    }
  }

  if (typeof password !== "string") {
    errors.push("Password is required and must be a string");
  } else {
    if (password.length < MIN_PASSWORD_LENGTH) {
      errors.push(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long`);
    } else if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
      errors.push(`Password must not exceed ${MAX_PASSWORD_BYTES} bytes`);
    } else if (CONTROL_CHAR_REGEX.test(password)) {
      errors.push("Password contains invalid characters");
    } else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      errors.push("Password must contain at least one letter and one number");
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      name: normalizedName,
      email: normalizedEmail,
      password
    }
  };
}

function validateLoginInput(body) {
  const errors = [];

  if (!isPlainObject(body)) {
    return { valid: false, errors: ["Request body must be a JSON object"] };
  }

  const { email, password } = body;

  let normalizedEmail = "";
  if (typeof email !== "string" || email.trim().length === 0) {
    errors.push("Email is required");
  } else {
    normalizedEmail = normalizeEmail(email);
    if (!isValidEmailFormat(normalizedEmail)) {
      errors.push("Please provide a valid email address");
    }
  }

  if (typeof password !== "string" || password.length === 0) {
    errors.push("Password is required");
  } else if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
    errors.push(`Password must not exceed ${MAX_PASSWORD_BYTES} bytes`);
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      email: normalizedEmail,
      password
    }
  };
}

function toPublicUser(user) {
  if (!user) {
    return null;
  }
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    created_at: user.created_at
  };
}

module.exports = {
  normalizeEmail,
  validateRegisterInput,
  validateLoginInput,
  toPublicUser
};
