const express = require("express");

function createTaskRoutes({
  taskController,
  requireAuth,
  verifyOrigin,
  requireJsonContentType,
  verifyCsrfToken
}) {
  const router = express.Router();

  // Prevent caching of personal task responses
  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    res.set("Pragma", "no-cache");
    next();
  });

  router.get("/", requireAuth, taskController.listTasks);

  router.get("/:id", requireAuth, taskController.getTaskById);

  router.post(
    "/",
    verifyOrigin,
    requireAuth,
    verifyCsrfToken,
    requireJsonContentType,
    taskController.createTask
  );

  router.put(
    "/:id",
    verifyOrigin,
    requireAuth,
    verifyCsrfToken,
    requireJsonContentType,
    taskController.updateTask
  );

  router.patch(
    "/:id/status",
    verifyOrigin,
    requireAuth,
    verifyCsrfToken,
    requireJsonContentType,
    taskController.updateTaskStatus
  );

  router.delete(
    "/:id",
    verifyOrigin,
    requireAuth,
    verifyCsrfToken,
    taskController.deleteTask
  );

  return router;
}

module.exports = {
  createTaskRoutes
};
