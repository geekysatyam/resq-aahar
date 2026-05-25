const express = require("express");
const User = require("../models/User");
const { authRequired } = require("../middleware/auth");

const router = express.Router();

router.patch("/me/location", authRequired, async (req, res) => {
  const { lat, lng } = req.body || {};
  if (lat == null || lng == null) return res.status(400).json({ error: "lat and lng required" });
  const la = Number(lat);
  const ln = Number(lng);
  if (Number.isNaN(la) || Number.isNaN(ln)) return res.status(400).json({ error: "Invalid coordinates" });
  await User.updateOne(
    { _id: req.user.id },
    { $set: { location: { type: "Point", coordinates: [ln, la] }, updated_at: new Date() } }
  );
  res.json({ ok: true });
});

router.patch("/me/capacity", authRequired, async (req, res) => {
  if (req.user.role !== "NGO") return res.status(403).json({ error: "NGO only" });
  const { capacity_status } = req.body || {};
  if (typeof capacity_status !== "boolean") return res.status(400).json({ error: "capacity_status boolean required" });
  await User.updateOne({ _id: req.user.id }, { $set: { capacity_status, updated_at: new Date() } });
  res.json({ ok: true });
});

router.patch("/me/inventory-reset", authRequired, async (req, res) => {
  if (req.user.role !== "NGO") return res.status(403).json({ error: "NGO only" });
  await User.updateOne({ _id: req.user.id }, { $set: { current_inventory_kg: 0, updated_at: new Date() } });
  res.json({ ok: true });
});

router.patch("/me/availability", authRequired, async (req, res) => {
  if (req.user.role !== "VOLUNTEER") return res.status(403).json({ error: "Volunteers only" });
  const { availability_status } = req.body || {};
  if (!["ONLINE", "OFFLINE", "BUSY"].includes(availability_status)) {
    return res.status(400).json({ error: "availability_status must be ONLINE | OFFLINE | BUSY" });
  }
  await User.updateOne({ _id: req.user.id }, { $set: { availability_status, updated_at: new Date() } });
  res.json({ ok: true, availability_status });
});

router.patch("/me/shortage", authRequired, async (req, res) => {
  if (req.user.role !== "NGO") return res.status(403).json({ error: "NGO only" });
  const { shortage_mode } = req.body || {};
  if (typeof shortage_mode !== "boolean") return res.status(400).json({ error: "shortage_mode boolean required" });
  await User.updateOne({ _id: req.user.id }, { $set: { shortage_mode, updated_at: new Date() } });

  if (shortage_mode) {
    const io = req.app.get("io");
    io?.emit("ngo_shortage", { ngo_id: req.user.id, name: req.user.name || "An NGO" });
  }
  res.json({ ok: true, shortage_mode });
});

router.patch("/me/profile", authRequired, async (req, res) => {
  const allowed = ["phone", "preferred_pickup_window", "donor_type", "vehicle_type",
    "service_radius_km", "food_type_preferences", "operating_hours", "max_capacity_kg",
    "max_daily_intake_kg", "beneficiary_count", "aadhaar_verified"];
  const update = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) update[key] = req.body[key];
  }
  if (!Object.keys(update).length) return res.status(400).json({ error: "No updatable fields provided" });
  update.updated_at = new Date();
  await User.updateOne({ _id: req.user.id }, { $set: update });
  res.json({ ok: true });
});

router.get("/ngos/nearby", authRequired, async (req, res) => {
  if (req.user.role !== "VOLUNTEER") return res.status(403).json({ error: "Volunteers only" });
  const me = await User.findById(req.user.id).select("location").lean();
  if (!me?.location) return res.status(400).json({ error: "Set your location first" });

  const rows = await User.aggregate([
    {
      $geoNear: {
        near: me.location,
        distanceField: "distance_m",
        spherical: true,
        query: { role: "NGO", kyc_status: "APPROVED", capacity_status: true, location: { $exists: true } },
        key: "location",
      },
    },
    { $match: { distance_m: { $lte: 25000 } } },
    { $sort: { shortage_mode: -1, distance_m: 1 } },
    { $limit: 50 },
    {
      $project: {
        _id: 0, id: "$_id", name: 1, capacity_status: 1, distance_m: 1,
        food_type_preferences: 1, operating_hours: 1, shortage_mode: 1,
        current_inventory_kg: 1, max_capacity_kg: 1, trust_score: 1,
      },
    },
  ]);
  res.json(rows);
});

module.exports = router;
