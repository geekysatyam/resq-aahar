const User = require("../models/User");

async function isVerifiedNGO(req, res, next) {
  if (!req.user) return res.status(401).json({ error: "Unauthorized" });
  if (req.user.role !== "NGO") return res.status(403).json({ error: "NGO only" });
  try {
    const u = await User.findById(req.user.id).select("kyc_status").lean();
    if (!u || u.kyc_status !== "APPROVED") {
      return res.status(403).json({ error: "NGO KYC not approved" });
    }
    next();
  } catch (e) {
    next(e);
  }
}

module.exports = { isVerifiedNGO };
