const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");

const { getConfig } = require("./utils/config");
const { createSessionStore } = require("./utils/session");
const { createAuthMiddleware } = require("./middleware/authMiddleware");
const { createCsrfMiddleware } = require("./middleware/csrfMiddleware");
const {
  createLoginRateLimiter,
  createRegisterRateLimiter
} = require("./middleware/rateLimitMiddleware");
const {
  notFoundHandler,
  errorHandler
} = require("./middleware/errorMiddleware");
const { createAuthController } = require("./controllers/authController");
const { createAuthRoutes } = require("./routes/authRoutes");
const { createTaskController } = require("./controllers/taskController");
const { createTaskRoutes } = require("./routes/taskRoutes");
const { createDashboardController } = require("./controllers/dashboardController");
const { createDashboardRoutes } = require("./routes/dashboardRoutes");

function createApp(options = {}) {
  const config = getConfig(options.configOverrides);
  const db = options.db || require("./database");

  const app = express();
  app.disable("x-powered-by");

  app.use(helmet());

  const allowedOriginSet = new Set(config.allowedOrigins);
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          return callback(null, true);
        }
        if (allowedOriginSet.has(origin)) {
          return callback(null, true);
        }
        const err = new Error("CORS origin not allowed");
        err.status = 403;
        err.code = "CORS_ORIGIN_DENIED";
        return callback(err);
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "X-CSRF-Token"]
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: "16kb" }));

  const sessionStore = createSessionStore(db, config);
  const { requireAuth } = createAuthMiddleware(sessionStore, config);
  const {
    verifyOrigin,
    requireJsonContentType,
    verifyCsrfToken
  } = createCsrfMiddleware(config);
  const loginRateLimiter = createLoginRateLimiter(config);
  const registerRateLimiter = createRegisterRateLimiter(config);

  const authController = createAuthController(db, sessionStore, config);
  const authRoutes = createAuthRoutes({
    authController,
    requireAuth,
    verifyOrigin,
    requireJsonContentType,
    verifyCsrfToken,
    loginRateLimiter,
    registerRateLimiter
  });

  const taskController = createTaskController(db);
  const taskRoutes = createTaskRoutes({
    taskController,
    requireAuth,
    verifyOrigin,
    requireJsonContentType,
    verifyCsrfToken
  });

  const dashboardController = createDashboardController(db, {
    getCurrentDate: options.getCurrentDate
  });
  const dashboardRoutes = createDashboardRoutes({
    dashboardController,
    requireAuth
  });

  app.locals.auth = {
    requireAuth,
    verifyOrigin,
    requireJsonContentType,
    verifyCsrfToken,
    sessionStore,
    config
  };

  app.get("/", (req, res) => {
    res.send("Student Task Manager Backend is running");
  });

  app.get("/api/health", (req, res) => {
    res.json({
      success: true,
      message: "Backend is working successfully"
    });
  });

  app.get("/api/database", (req, res) => {
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all();

    res.json({
      success: true,
      message: "Database connected successfully",
      tables
    });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/tasks", taskRoutes);
  app.use("/api/dashboard", dashboardRoutes);

  if (typeof options.registerRoutes === "function") {
    options.registerRoutes(app, app.locals.auth);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = {
  createApp
};
