const express = require("express");

function createDashboardRoutes({ dashboardController, requireAuth }) {
  const router = express.Router();

  // Prevent caching of personal dashboard statistics
  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    res.set("Pragma", "no-cache");
    next();
  });

  router.get("/", requireAuth, dashboardController.getDashboard);

  return router;
}

module.exports = {
  createDashboardRoutes
};
