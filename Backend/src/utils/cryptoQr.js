const crypto = require("crypto");

function randomQrToken() {
  return crypto.randomBytes(24).toString("base64url");
}

function hashQrToken(raw) {
  return crypto.createHash("sha256").update(raw, "utf8").digest("hex");
}

module.exports = { randomQrToken, hashQrToken };
