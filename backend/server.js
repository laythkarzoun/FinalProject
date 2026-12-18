require("dotenv").config();

const db = require("./database");
const { getConfig } = require("./utils/config");
const { createApp } = require("./app");

const config = getConfig();
const app = createApp({ db });

const server = app.listen(config.port, () => {
  console.log(`Server running at http://localhost:${config.port}`);
});

module.exports = {
  app,
  server
};
