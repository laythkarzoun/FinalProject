const { clearAuthCookies } = require("../utils/cookies");
const { toPublicUser } = require("../utils/validation");

function createAuthMiddleware(sessionStore, config) {
  function requireAuth(req, res, next) {
    const rawSessionToken = req.cookies?.[config.sessionCookieName];

    if (!rawSessionToken) {
      return res.status(401).json({
        success: false,
        message: "Authentication required"
      });
    }

    const activeSession = sessionStore.findActiveSession(rawSessionToken);
    if (!activeSession) {
      clearAuthCookies(res, config);
      return res.status(401).json({
        success: false,
        message: "Authentication required"
      });
    }

    req.user = toPublicUser(activeSession.user);
    req.session = activeSession.session;
    return next();
  }

  return {
    requireAuth
  };
}

module.exports = {
  createAuthMiddleware
};
