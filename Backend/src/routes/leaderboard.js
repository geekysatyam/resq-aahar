const express = require("express");
const User = require("../models/User");

const router = express.Router();

router.get("/leaderboard", async (req, res) => {
  const role = (req.query.role || "DONOR").toUpperCase();
  const period = req.query.period || "alltime";

  if (!["DONOR", "VOLUNTEER"].includes(role)) {
    return res.status(400).json({ error: "role must be DONOR or VOLUNTEER" });
  }

  const sortField = period === "alltime" ? "points" : period === "month" ? "monthly_points" : "weekly_deliveries";

  const rows = await User.find({ role, kyc_status: "APPROVED", is_active: true })
    .sort({ [sortField]: -1 })
    .limit(10)
    .select("name donor_type vehicle_type points monthly_points weekly_deliveries badges reputation_score total_deliveries verified_badge")
    .lean();

  const out = rows.map((u, i) => ({
    rank: i + 1,
    id: u._id,
    name: u.name,
    score: u[sortField] || 0,
    points: u.points,
    badges: u.badges || [],
    ...(role === "DONOR"
      ? { donor_type: u.donor_type, verified_badge: u.verified_badge }
      : { vehicle_type: u.vehicle_type, reputation_score: u.reputation_score, total_deliveries: u.total_deliveries }),
  }));

  res.json({ role, period, entries: out });
});

module.exports = router;
