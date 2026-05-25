const express = require("express");
const PlatformConfig = require("../models/PlatformConfig");
const User = require("../models/User");
const { authRequired } = require("../middleware/auth");

const router = express.Router();

router.use(authRequired, (req, res, next) => {
  if (req.user.role?.toUpperCase() !== "SUPER_ADMIN")
    return res.status(403).json({ error: "Super admin only" });
  next();
});

router.get("/superadmin/config", async (_req, res) => {
  let cfg = await PlatformConfig.findById("singleton").lean();
  if (!cfg) {
    cfg = await PlatformConfig.create({ _id: "singleton" });
    cfg = cfg.toObject();
  }
  res.json({ ...cfg, id: cfg._id });
});

router.patch("/superadmin/config", async (req, res) => {
  const allowed = [
    "welcome_banner", "max_volunteer_radius_km", "min_donation_kg",
    "points_per_delivery", "points_per_kg", "grace_period_minutes",
    "maintenance_mode", "maintenance_message", "contact_email",
  ];
  const update = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) update[key] = req.body[key];
  }
  if (!Object.keys(update).length) return res.status(400).json({ error: "No updatable fields" });
  const cfg = await PlatformConfig.findByIdAndUpdate(
    "singleton",
    { $set: update },
    { upsert: true, new: true }
  ).lean();
  res.json({ ...cfg, id: cfg._id });
});

module.exports = router;
