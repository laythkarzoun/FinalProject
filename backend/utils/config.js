const DEFAULT_PORT = 3000;
const DEFAULT_CORS_ORIGINS = ["http://localhost:5173"];
const DEFAULT_SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const DEFAULT_BCRYPT_ROUNDS = 12;
const DEFAULT_LOGIN_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const DEFAULT_LOGIN_RATE_LIMIT_MAX = 5;
const DEFAULT_REGISTER_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const DEFAULT_REGISTER_RATE_LIMIT_MAX = 20;

function parsePositiveInt(value, fallback) {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }
  const parsed = Number.parseInt(String(value), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseAllowedOrigins(raw) {
  if (!raw || typeof raw !== "string") {
    return [...DEFAULT_CORS_ORIGINS];
  }
  const parsed = raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : [...DEFAULT_CORS_ORIGINS];
}

function getConfig(overrides = {}) {
  const nodeEnv = overrides.nodeEnv ?? process.env.NODE_ENV ?? "development";
  const isProduction =
    overrides.isProduction ?? nodeEnv === "production";

  const rawRounds = parsePositiveInt(
    overrides.bcryptRounds ?? process.env.BCRYPT_ROUNDS,
    DEFAULT_BCRYPT_ROUNDS
  );
  const bcryptRounds = Math.min(Math.max(rawRounds, 10), 14);

  return {
    nodeEnv,
    isProduction,
    port: parsePositiveInt(overrides.port ?? process.env.PORT, DEFAULT_PORT),
    allowedOrigins:
      overrides.allowedOrigins ?? parseAllowedOrigins(process.env.CORS_ORIGIN),
    sessionCookieName: "stm_session",
    csrfCookieName: "stm_csrf_token",
    sessionTtlMs: parsePositiveInt(
      overrides.sessionTtlMs ?? process.env.SESSION_TTL_MS,
      DEFAULT_SESSION_TTL_MS
    ),
    bcryptRounds,
    loginRateLimitWindowMs: parsePositiveInt(
      overrides.loginRateLimitWindowMs ?? process.env.LOGIN_RATE_LIMIT_WINDOW_MS,
      DEFAULT_LOGIN_RATE_LIMIT_WINDOW_MS
    ),
    loginRateLimitMax: parsePositiveInt(
      overrides.loginRateLimitMax ?? process.env.LOGIN_RATE_LIMIT_MAX,
      DEFAULT_LOGIN_RATE_LIMIT_MAX
    ),
    registerRateLimitWindowMs: parsePositiveInt(
      overrides.registerRateLimitWindowMs ??
        process.env.REGISTER_RATE_LIMIT_WINDOW_MS,
      DEFAULT_REGISTER_RATE_LIMIT_WINDOW_MS
    ),
    registerRateLimitMax: parsePositiveInt(
      overrides.registerRateLimitMax ?? process.env.REGISTER_RATE_LIMIT_MAX,
      DEFAULT_REGISTER_RATE_LIMIT_MAX
    )
  };
}

module.exports = {
  getConfig,
  DEFAULT_PORT,
  DEFAULT_CORS_ORIGINS,
  DEFAULT_SESSION_TTL_MS,
  DEFAULT_BCRYPT_ROUNDS
};
