const express = require("express");

function createAuthRoutes({
  authController,
  requireAuth,
  verifyOrigin,
  requireJsonContentType,
  verifyCsrfToken,
  loginRateLimiter,
  registerRateLimiter
}) {
  const router = express.Router();

  // Prevent caching of authentication responses
  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    res.set("Pragma", "no-cache");
    next();
  });

  router.post(
    "/register",
    verifyOrigin,
    registerRateLimiter,
    requireJsonContentType,
    authController.register
  );

  router.post(
    "/login",
    verifyOrigin,
    loginRateLimiter,
    requireJsonContentType,
    authController.login
  );

  router.post(
    "/logout",
    verifyOrigin,
    requireAuth,
    verifyCsrfToken,
    authController.logout
  );

  router.get("/me", requireAuth, authController.me);

  return router;
}

module.exports = {
  createAuthRoutes
};
