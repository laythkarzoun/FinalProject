const { rateLimit } = require("express-rate-limit");

function createLoginRateLimiter(config) {
  return rateLimit({
    windowMs: config.loginRateLimitWindowMs,
    limit: config.loginRateLimitMax,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      success: false,
      message: "Too many failed login attempts. Please try again later."
    }
  });
}

function createRegisterRateLimiter(config) {
  return rateLimit({
    windowMs: config.registerRateLimitWindowMs,
    limit: config.registerRateLimitMax,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      success: false,
      message: "Too many registration attempts. Please try again later."
    }
  });
}

module.exports = {
  createLoginRateLimiter,
  createRegisterRateLimiter
};
