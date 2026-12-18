const {
  hashToken,
  isValidTokenFormat,
  timingSafeEqualHex
} = require("../utils/crypto");

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const ALLOWED_FETCH_SITES = new Set(["same-origin", "same-site", "none"]);

function createCsrfMiddleware(config) {
  const allowedOriginSet = new Set(config.allowedOrigins);

  function verifyOrigin(req, res, next) {
    if (SAFE_METHODS.has(req.method)) {
      return next();
    }

    const secFetchSite = req.get("Sec-Fetch-Site");
    if (secFetchSite && !ALLOWED_FETCH_SITES.has(secFetchSite.toLowerCase())) {
      return res.status(403).json({
        success: false,
        message: "Cross-site request blocked"
      });
    }

    const origin = req.get("Origin");
    if (origin !== undefined) {
      if (!allowedOriginSet.has(origin)) {
        return res.status(403).json({
          success: false,
          message: "Untrusted request origin"
        });
      }
      return next();
    }

    const referer = req.get("Referer");
    if (referer !== undefined) {
      try {
        const refererOrigin = new URL(referer).origin;
        if (!allowedOriginSet.has(refererOrigin)) {
          return res.status(403).json({
            success: false,
            message: "Untrusted request referer"
          });
        }
      } catch {
        return res.status(403).json({
          success: false,
          message: "Invalid request referer"
        });
      }
    }

    return next();
  }

  function requireJsonContentType(req, res, next) {
    if (SAFE_METHODS.has(req.method)) {
      return next();
    }

    if (!req.is("application/json")) {
      return res.status(415).json({
        success: false,
        message: "Content-Type must be application/json"
      });
    }

    return next();
  }

  function verifyCsrfToken(req, res, next) {
    if (SAFE_METHODS.has(req.method)) {
      return next();
    }

    if (!req.session || !req.session.csrfTokenHash) {
      return res.status(401).json({
        success: false,
        message: "Authentication required"
      });
    }

    const headerToken = req.get("X-CSRF-Token");
    if (!isValidTokenFormat(headerToken)) {
      return res.status(403).json({
        success: false,
        message: "Invalid or missing CSRF token"
      });
    }

    const providedHash = hashToken(headerToken);
    if (!timingSafeEqualHex(providedHash, req.session.csrfTokenHash)) {
      return res.status(403).json({
        success: false,
        message: "Invalid or missing CSRF token"
      });
    }

    return next();
  }

  return {
    verifyOrigin,
    requireJsonContentType,
    verifyCsrfToken
  };
}

module.exports = {
  createCsrfMiddleware
};
