const express = require("express");
const User = require("../models/User");
const Donation = require("../models/Donation");

const router = express.Router();

router.get("/users/profile/:id", async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, role: "DONOR", is_active: true })
    .select("name points badges streak_days verified_badge donor_type created_at")
    .lean();
  if (!user) return res.status(404).json({ error: "Donor profile not found" });

  const [deliveredCount, aggResult] = await Promise.all([
    Donation.countDocuments({ donor_id: user._id, status: "DELIVERED" }),
    Donation.aggregate([
      { $match: { donor_id: user._id, status: "DELIVERED" } },
      { $group: { _id: null, total_kg: { $sum: "$ai_payload.weight_kg" }, total_co2: { $sum: "$co2_saved" } } },
    ]),
  ]);

  const stats = aggResult[0] || {};
  res.json({
    id: user._id,
    name: user.name,
    points: user.points ?? 0,
    badges: user.badges ?? [],
    streak_days: user.streak_days ?? 0,
    verified_badge: user.verified_badge ?? false,
    donor_type: user.donor_type ?? null,
    member_since: user.created_at,
    deliveries_completed: deliveredCount,
    total_kg_rescued: Math.round((stats.total_kg ?? 0) * 10) / 10,
    total_co2_saved: Math.round((stats.total_co2 ?? 0) * 100) / 100,
    meals_estimated: Math.round((stats.total_kg ?? 0) * 2),
  });
});

module.exports = router;
