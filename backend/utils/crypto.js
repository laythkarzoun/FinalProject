const crypto = require("crypto");

const TOKEN_BYTES = 32; // 256 bits -> 64 hex chars
const HEX_TOKEN_REGEX = /^[a-f0-9]{64}$/i;

function generateRandomToken() {
  return crypto.randomBytes(TOKEN_BYTES).toString("hex");
}

function hashToken(token) {
  return crypto.createHash("sha256").update(token, "utf8").digest("hex");
}

function isValidTokenFormat(token) {
  return typeof token === "string" && HEX_TOKEN_REGEX.test(token);
}

function timingSafeEqualHex(a, b) {
  if (typeof a !== "string" || typeof b !== "string") {
    return false;
  }
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

module.exports = {
  generateRandomToken,
  hashToken,
  isValidTokenFormat,
  timingSafeEqualHex
};
