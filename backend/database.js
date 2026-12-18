const path = require("path");
const { initializeDatabase } = require("./utils/initDatabase");

const dbPath = process.env.DB_PATH || path.join(__dirname, "database.sqlite");
const db = initializeDatabase(dbPath);

if (process.env.NODE_ENV !== "test") {
  console.log("Database initialized successfully");
}

module.exports = db;
