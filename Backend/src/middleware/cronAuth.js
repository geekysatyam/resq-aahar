/** Protects Vercel Cron / internal job routes. */
function cronAuthRequired(req, res, next) {
  const secret = process.env.CRON_SECRET || process.env.INTERNAL_SERVICE_SECRET;
  if (!secret) {
    return res.status(503).json({ error: "CRON_SECRET or INTERNAL_SERVICE_SECRET not configured" });
  }

  const bearer = (req.headers.authorization || "").match(/^Bearer\s+(.+)$/i)?.[1];
  const header = req.headers["x-cron-secret"];
  if (bearer === secret || header === secret) return next();

  return res.status(401).json({ error: "Unauthorized" });
}

module.exports = { cronAuthRequired };
