const express = require("express");
const Donation = require("../models/Donation");
const { authRequired } = require("../middleware/auth");
const { requireRole } = require("../middleware/requireRole");

const router = express.Router();

router.get(
  "/donors/analytics",
  authRequired,
  requireRole("DONOR"),
  async (req, res) => {
    const donorId = req.user.id;

    const now = new Date();
    const startUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));

    const totalsAgg = await Donation.aggregate([
      { $match: { donor_id: donorId, status: "DELIVERED" } },
      {
        $group: {
          _id: null,
          total_food_kg: {
            $sum: {
              $convert: {
                input: "$ai_payload.weight_kg",
                to: "double",
                onError: 0,
                onNull: 0,
              },
            },
          },
          total_co2_kg: { $sum: { $ifNull: ["$co2_saved", 0] } },
        },
      },
    ]);

    const monthly = await Donation.aggregate([
      { $match: { donor_id: donorId } },
      {
        $lookup: {
          from: "deliveries",
          let: { did: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$donation_id", "$$did"] },
                status: "COMPLETED",
                delivered_at: { $ne: null, $gte: startUtc },
              },
            },
          ],
          as: "del",
        },
      },
      { $unwind: "$del" },
      {
        $group: {
          _id: {
            y: { $year: "$del.delivered_at" },
            m: { $month: "$del.delivered_at" },
          },
          food_kg: {
            $sum: {
              $convert: {
                input: "$ai_payload.weight_kg",
                to: "double",
                onError: 0,
                onNull: 0,
              },
            },
          },
        },
      },
      { $sort: { "_id.y": 1, "_id.m": 1 } },
    ]);

    const labels = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      labels.push({
        key: d.toISOString().slice(0, 7),
        label: d.toLocaleString("en", { month: "short", year: "numeric" }),
      });
    }

    const byKey = Object.fromEntries(
      monthly.map((r) => {
        const y = r._id.y;
        const m = String(r._id.m).padStart(2, "0");
        return [`${y}-${m}`, Number(r.food_kg) || 0];
      })
    );

    const chart = labels.map((L) => ({
      month: L.label,
      foodKg: byKey[L.key] ?? 0,
    }));

    res.json({
      total_food_kg_rescued: Number(totalsAgg[0]?.total_food_kg) || 0,
      total_co2_saved_kg: Number(totalsAgg[0]?.total_co2_kg) || 0,
      last_6_months: chart,
    });
  }
);

module.exports = router;
