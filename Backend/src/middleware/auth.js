const jwt = require("jsonwebtoken");

function authRequired(req, res, next) {
  const h = req.headers.authorization || "";
  const m = h.match(/^Bearer\s+(.+)$/i);
  if (!m) return res.status(401).json({ error: "Missing bearer token" });
  try {
    const payload = jwt.verify(m[1], process.env.JWT_SECRET);
    req.user = {
      id: payload.sub,
      role: payload.role,
      kyc_status: payload.kyc_status,
    };
    next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
}

function optionalAuth(req, _res, next) {
  const h = req.headers.authorization || "";
  const m = h.match(/^Bearer\s+(.+)$/i);
  if (!m) return next();
  try {
    const payload = jwt.verify(m[1], process.env.JWT_SECRET);
    req.user = { id: payload.sub, role: payload.role, kyc_status: payload.kyc_status };
  } catch {
    req.user = null;
  }
  next();
}

module.exports = { authRequired, optionalAuth };
