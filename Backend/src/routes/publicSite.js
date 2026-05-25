const express = require("express");
const User = require("../models/User");
const Donation = require("../models/Donation");
const Delivery = require("../models/Delivery");
const Article = require("../models/Article");
const { withIdMany } = require("../utils/mongoDoc");

const router = express.Router();

router.get("/stats/public", async (_req, res) => {
  try {
    const [meals_rescued, active_volunteers, partner_ngos, co2Agg, kg_agg, today_agg] = await Promise.all([
      Donation.countDocuments({ status: "DELIVERED" }),
      User.countDocuments({ role: "VOLUNTEER", kyc_status: "APPROVED" }),
      User.countDocuments({ role: "NGO", kyc_status: "APPROVED" }),
      Donation.aggregate([
        { $match: { status: "DELIVERED" } },
        { $group: { _id: null, t: { $sum: { $ifNull: ["$co2_saved", 0] } } } },
      ]),
      Donation.aggregate([
        { $match: { status: "DELIVERED" } },
        { $group: { _id: null, t: { $sum: { $ifNull: ["$ai_payload.weight_kg", 0] } } } },
      ]),
      Donation.aggregate([
        {
          $match: {
            status: "DELIVERED",
            created_at: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) },
          },
        },
        { $group: { _id: null, t: { $sum: { $ifNull: ["$ai_payload.weight_kg", 0] } } } },
      ]),
    ]);
    res.json({
      meals_rescued,
      active_volunteers,
      partner_ngos,
      co2_saved_kg: Math.round(Number(co2Agg[0]?.t ?? 0)),
      total_kg_rescued: Math.round(Number(kg_agg[0]?.t ?? 0)),
      meals_today: Math.round(Number(today_agg[0]?.t ?? 0)),
    });
  } catch (e) {
    console.error("stats/public", e);
    res.status(500).json({ error: "Stats unavailable" });
  }
});

router.get("/articles", async (_req, res) => {
  try {
    const rows = await Article.find({ published: true })
      .sort({ published_at: -1, created_at: -1 })
      .limit(24)
      .select("title slug excerpt category published_at created_at")
      .lean();
    res.json(withIdMany(rows));
  } catch (e) {
    res.status(500).json({ error: "Articles unavailable" });
  }
});

router.get("/ngos/public", async (_req, res) => {
  try {
    const rows = await User.find({ role: "NGO", kyc_status: "APPROVED" })
      .select("name food_type_preferences operating_hours capacity_status shortage_mode trust_score beneficiary_count current_inventory_kg max_capacity_kg location")
      .limit(50)
      .lean();
    const out = rows.map((n) => ({
      id: n._id,
      name: n.name,
      food_type_preferences: n.food_type_preferences || [],
      operating_hours: n.operating_hours,
      capacity_status: n.capacity_status,
      shortage_mode: n.shortage_mode,
      trust_score: n.trust_score,
      beneficiary_count: n.beneficiary_count,
      fill_percent: n.max_capacity_kg > 0
        ? Math.round((n.current_inventory_kg / n.max_capacity_kg) * 100)
        : 0,
    }));
    res.json(out);
  } catch (e) {
    res.status(500).json({ error: "NGO directory unavailable" });
  }
});

router.get("/activity/recent", async (_req, res) => {
  try {
    const deliveries = await Delivery.find({ status: "COMPLETED" })
      .sort({ delivered_at: -1 })
      .limit(8)
      .lean();

    const donationIds = deliveries.map((d) => d.donation_id);
    const ngoIds = [...new Set(deliveries.map((d) => d.ngo_id))];

    const [donations, ngos] = await Promise.all([
      Donation.find({ _id: { $in: donationIds } }).select("ai_payload donor_id").lean(),
      User.find({ _id: { $in: ngoIds } }).select("name").lean(),
    ]);

    const donorIds = [...new Set(donations.map((d) => d.donor_id))];
    const donors = await User.find({ _id: { $in: donorIds } }).select("name donor_type").lean();

    const donMap = Object.fromEntries(donations.map((d) => [d._id, d]));
    const ngoMap = Object.fromEntries(ngos.map((n) => [n._id, n.name]));
    const donorMap = Object.fromEntries(donors.map((d) => [d._id, d]));

    const out = deliveries.map((del) => {
      const don = donMap[del.donation_id];
      const donor = don ? donorMap[don.donor_id] : null;
      const kg = don?.ai_payload?.weight_kg ?? 0;
      return {
        id: del._id,
        donor_name: donor ? anonymise(donor.name) : "A donor",
        ngo_name: ngoMap[del.ngo_id] || "An NGO",
        weight_kg: kg,
        delivered_at: del.delivered_at,
      };
    });
    res.json(out);
  } catch (e) {
    res.status(500).json({ error: "Activity unavailable" });
  }
});

function anonymise(name) {
  if (!name) return "A donor";
  const parts = name.trim().split(" ");
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

module.exports = router;
