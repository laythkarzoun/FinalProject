function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: "Endpoint not found"
  });
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err && err.code === "CORS_ORIGIN_DENIED") {
    return res.status(403).json({
      success: false,
      message: "Origin not allowed"
    });
  }

  if (
    err &&
    (err.type === "entity.parse.failed" ||
      (err instanceof SyntaxError && err.status === 400))
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON payload"
    });
  }

  if (err && err.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "Request payload too large"
    });
  }

  if (process.env.NODE_ENV !== "test") {
    console.error("Unhandled server error:", err?.code || err?.name || "Error");
  }

  return res.status(500).json({
    success: false,
    message: "Internal server error"
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};
