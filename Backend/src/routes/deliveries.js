const express = require("express");
const crypto = require("crypto");
const User = require("../models/User");
const Donation = require("../models/Donation");
const Delivery = require("../models/Delivery");
const Rating = require("../models/Rating");
const { authRequired } = require("../middleware/auth");
const { requireRole } = require("../middleware/requireRole");
const { isVerifiedNGO } = require("../middleware/isVerifiedNGO");
const { coordsFromGeoPoint, isWithinMeters } = require("../utils/geo");
const { withId } = require("../utils/mongoDoc");
const { sendDonationReceived, sendDeliveryComplete } = require("../services/email");
const { pushNotification } = require("../utils/notify");

const router = express.Router();

function otp4() {
  return String(crypto.randomInt(0, 10000)).padStart(4, "0");
}

router.get("/deliveries/active-driver", authRequired, requireRole("VOLUNTEER"), async (req, res) => {
  const rows = await Delivery.find({
    driver_id: req.user.id,
    status: { $in: ["ACCEPTED", "EN_ROUTE_NGO"] },
  })
    .sort({ created_at: 1 })
    .lean();

  const donationIds = [...new Set(rows.map((r) => r.donation_id))];
  const donations = await Donation.find({ _id: { $in: donationIds } }).lean();
  const donMap = Object.fromEntries(donations.map((d) => [d._id, d]));

  const donorIds = [...new Set(donations.map((d) => d.donor_id))];
  const ngoIds = [...new Set(rows.map((r) => r.ngo_id))];
  const names = await User.find({ _id: { $in: [...donorIds, ...ngoIds] } })
    .select("name location")
    .lean();
  const userById = Object.fromEntries(names.map((u) => [u._id, u]));

  const out = rows.map((del) => {
    const d = donMap[del.donation_id];
    return {
      ...withId(del),
      donation_status: d?.status,
      ai_payload: d?.ai_payload,
      image_url: d?.image_url,
      donor_name: d ? userById[d.donor_id]?.name : null,
      ngo_name: userById[del.ngo_id]?.name ?? null,
      ngo_location: userById[del.ngo_id]?.location ?? null,
    };
  });

  res.json(out);
});

router.post(
  "/deliveries/plan-batch-route",
  authRequired,
  requireRole("VOLUNTEER"),
  async (req, res) => {
    const { delivery_ids } = req.body || {};
    if (!Array.isArray(delivery_ids) || delivery_ids.length < 2) {
      return res.status(400).json({ error: "delivery_ids must be an array of at least 2 ids" });
    }
    const { computeRoute } = require("../services/pythonClient");

    const dels = await Delivery.find({
      _id: { $in: delivery_ids },
      driver_id: req.user.id,
    }).lean();

    if (dels.length !== delivery_ids.length) {
      return res.status(400).json({ error: "Invalid delivery selection" });
    }

    const ngoId = dels[0].ngo_id;
    if (!dels.every((x) => x.ngo_id === ngoId)) {
      return res.status(400).json({ error: "All stops must use the same NGO" });
    }
    if (!dels.every((x) => x.status === "ACCEPTED")) {
      return res.status(400).json({ error: "All deliveries must be in ACCEPTED (pre-pickup) state" });
    }

    const driverLoc = await User.findById(req.user.id).select("location").lean();
    const ngoRow = await User.findById(ngoId).select("location").lean();
    const dCoords = coordsFromGeoPoint(driverLoc?.location);
    const nCoords = coordsFromGeoPoint(ngoRow?.location);
    if (!dCoords || !nCoords) {
      return res.status(400).json({ error: "Driver or NGO location missing" });
    }

    const pickups = [];
    for (const row of dels) {
      const don = await Donation.findById(row.donation_id).select("pickup_location").lean();
      const pg = coordsFromGeoPoint(don?.pickup_location);
      if (!pg) return res.status(400).json({ error: "Pickup location missing" });
      pickups.push({ lat: pg.lat, lng: pg.lng });
    }

    const rt = await computeRoute({
      start: { lat: dCoords.lat, lng: dCoords.lng },
      stops: pickups,
      end: { lat: nCoords.lat, lng: nCoords.lng },
    });
    const poly = rt.polyline || null;

    await Delivery.updateMany(
      { _id: { $in: delivery_ids }, driver_id: req.user.id },
      {
        $set: {
          ...(poly ? { route_polyline: poly } : {}),
          updated_at: new Date(),
        },
      }
    );

    res.json({ ok: true, polyline: rt.polyline, legs: rt.legs });
  }
);

router.get("/deliveries/inbound-ngo", authRequired, isVerifiedNGO, async (req, res) => {
  const rows = await Delivery.find({
    ngo_id: req.user.id,
    status: { $in: ["ACCEPTED", "EN_ROUTE_NGO"] },
  })
    .sort({ created_at: -1 })
    .lean();

  const donationIds = rows.map((r) => r.donation_id);
  const driverIds = [...new Set(rows.map((r) => r.driver_id))];
  const [donations, drivers] = await Promise.all([
    Donation.find({ _id: { $in: donationIds } }).lean(),
    User.find({ _id: { $in: driverIds } }).select("name").lean(),
  ]);
  const donMap = Object.fromEntries(donations.map((d) => [d._id, d]));
  const drvMap = Object.fromEntries(drivers.map((u) => [u._id, u.name]));

  const out = rows.map((del) => {
    const d = donMap[del.donation_id];
    return {
      id: del._id,
      dropoff_otp: del.dropoff_otp,
      status: del.status,
      claimed_at: del.claimed_at,
      donation_id: del.donation_id,
      ai_payload: d?.ai_payload,
      donation_status: d?.status,
      driver_name: drvMap[del.driver_id] ?? null,
    };
  });

  res.json(out);
});

router.post("/deliveries/:id/ping", authRequired, requireRole("VOLUNTEER"), async (req, res) => {
  const { lat, lng } = req.body || {};
  if (lat == null || lng == null)
    return res.status(400).json({ error: "lat, lng required" });
  const la = Number(lat);
  const ln = Number(lng);

  const del = await Delivery.findOne({ _id: req.params.id, driver_id: req.user.id }).lean();
  if (!del) return res.status(404).json({ error: "Delivery not found" });
  if (!["ACCEPTED", "EN_ROUTE_NGO"].includes(del.status))
    return res.status(400).json({ error: "Inactive delivery" });

  const point = { type: "Point", coordinates: [ln, la] };
  const set = {
    driver_last_location: point,
    driver_last_at: new Date(),
    updated_at: new Date(),
  };
  if (!del.driver_first_location) {
    set.driver_first_location = point;
  }

  await Delivery.updateOne({ _id: del._id }, { $set: set });
  res.json({ ok: true });
});

router.post(
  "/deliveries/:id/request-dropoff-otp",
  authRequired,
  requireRole("VOLUNTEER"),
  async (req, res) => {
    const { lat, lng } = req.body || {};
    if (lat == null || lng == null)
      return res.status(400).json({ error: "lat, lng required" });
    const la = Number(lat);
    const ln = Number(lng);

    const del = await Delivery.findOne({
      _id: req.params.id,
      driver_id: req.user.id,
      status: "EN_ROUTE_NGO",
    }).lean();
    if (!del) {
      const exists = await Delivery.findOne({
        _id: req.params.id,
        driver_id: req.user.id,
      }).lean();
      if (!exists) return res.status(404).json({ error: "Not found" });
      return res.status(400).json({ error: "Not en route to NGO" });
    }

    const ngoRow = await User.findById(del.ngo_id).select("location").lean();
    const ngoLoc = coordsFromGeoPoint(ngoRow?.location);
    if (!ngoLoc) return res.status(400).json({ error: "NGO location missing" });

    if (!isWithinMeters(ln, la, ngoLoc.lng, ngoLoc.lat, 50)) {
      return res.status(400).json({ error: "Must be within 50m of NGO to request OTP" });
    }

    const code = otp4();
    await Delivery.updateOne(
      { _id: del._id },
      { $set: { dropoff_otp: code, updated_at: new Date() } }
    );

    const io = req.app.get("io");
    io?.to(`user:${del.ngo_id}`).emit("dropoff_otp_ready", {
      deliveryId: del._id,
      donationId: del.donation_id,
      otp: code,
    });
    res.json({ ok: true, message: "OTP sent to NGO dashboard" });
  }
);

router.post(
  "/deliveries/:id/complete-dropoff",
  authRequired,
  requireRole("VOLUNTEER"),
  async (req, res) => {
    const { lat, lng, otp } = req.body || {};
    if (lat == null || lng == null || !otp)
      return res.status(400).json({ error: "lat, lng, otp required" });
    const la = Number(lat);
    const ln = Number(lng);

    const pre = await Delivery.findOne({
      _id: req.params.id,
      driver_id: req.user.id,
      status: "EN_ROUTE_NGO",
    }).lean();
    if (!pre) return res.status(404).json({ error: "Not found" });

    if (!pre.dropoff_otp) {
      return res.status(400).json({ error: "Request NGO OTP first" });
    }
    if (!/^\d{4}$/.test(String(otp))) {
      return res.status(400).json({ error: "OTP must be a 4-digit code" });
    }
    if (String(otp) !== String(pre.dropoff_otp)) {
      return res.status(400).json({ error: "Invalid OTP" });
    }

    const ngoRow = await User.findById(pre.ngo_id).select("location").lean();
    const ngoLoc = coordsFromGeoPoint(ngoRow?.location);
    if (!ngoLoc || !isWithinMeters(ln, la, ngoLoc.lng, ngoLoc.lat, 50)) {
      return res.status(400).json({ error: "Must be inside NGO geofence" });
    }

    const don = await Donation.findById(pre.donation_id).lean();
    if (!don) return res.status(404).json({ error: "Not found" });
    if (don.status !== "IN_TRANSIT") {
      return res.status(400).json({ error: "Donation is not in transit state" });
    }
    const payload = typeof don.ai_payload === "string" ? JSON.parse(don.ai_payload) : don.ai_payload;
    // Handle either string/number for weight_kg or fallback to 10
    let weightKg = 10;
    if (payload?.weight_kg) weightKg = Number(payload.weight_kg);
    else if (payload?.items?.[0]?.quantity_estimate) { 
        // fallback parsing if possible
        const q = parseFloat(payload.items[0].quantity_estimate);
        if (!isNaN(q)) weightKg = q;
    }
    const co2Saved = weightKg * 2.5;

    const del = await Delivery.findOneAndUpdate(
      {
        _id: pre._id,
        driver_id: req.user.id,
        status: "EN_ROUTE_NGO",
        dropoff_otp: String(otp),
      },
      {
        $set: {
          status: "COMPLETED",
          delivered_at: new Date(),
          updated_at: new Date(),
        },
      },
      { new: true }
    );
    if (!del) return res.status(400).json({ error: "Invalid delivery state" });

    await Donation.updateOne(
      { _id: pre.donation_id },
      { $set: { status: "DELIVERED", co2_saved: co2Saved } }
    );

    await User.updateOne({ _id: don.donor_id }, { $inc: { points: 10 } });
    await User.updateOne({ _id: req.user.id }, { $inc: { points: 20 } });
    
    // Add math to NGO current_inventory_kg
    await User.updateOne({ _id: pre.ngo_id, role: "NGO" }, { $inc: { current_inventory_kg: weightKg } });

    const io = req.app.get("io");
    io?.to(`user:${don.donor_id}`).emit("donation_delivered", { donationId: pre.donation_id });

    // email donor
    const [donorUser, ngoUser] = await Promise.all([
      User.findById(don.donor_id).select("name email").lean(),
      User.findById(pre.ngo_id).select("name").lean(),
    ]);
    if (donorUser) sendDeliveryComplete(donorUser.email, donorUser.name, ngoUser?.name || "the NGO").catch(() => {});

    res.json({ ok: true });
  }
);

router.post(
  "/deliveries/:id/rate-volunteer",
  authRequired,
  isVerifiedNGO,
  async (req, res) => {
    const { punctuality, condition, behaviour, note } = req.body || {};
    if ([punctuality, condition, behaviour].some((v) => !v || v < 1 || v > 5)) {
      return res.status(400).json({ error: "punctuality, condition, behaviour must be 1-5" });
    }

    const del = await Delivery.findOne({ _id: req.params.id, ngo_id: req.user.id, status: "COMPLETED" }).lean();
    if (!del) return res.status(404).json({ error: "Delivery not found or not completed" });

    const existing = await Rating.findOne({ delivery_id: del._id }).lean();
    if (existing) return res.status(409).json({ error: "Already rated" });

    const average = +((punctuality + condition + behaviour) / 3).toFixed(2);
    await Rating.create({
      delivery_id: del._id,
      volunteer_id: del.driver_id,
      ngo_id: req.user.id,
      punctuality,
      condition,
      behaviour,
      average,
      note: note || "",
    });

    const allRatings = await Rating.find({ volunteer_id: del.driver_id }).select("average").lean();
    const newScore = +(allRatings.reduce((s, r) => s + r.average, 0) / allRatings.length).toFixed(2);
    await User.updateOne(
      { _id: del.driver_id },
      { $set: { reputation_score: newScore }, $inc: { total_deliveries: 0 } }
    );

    await pushNotification(
      del.driver_id,
      "RATING_RECEIVED",
      `You received a ${average}/5 rating from ${req.user.name || "an NGO"}`,
      `/dashboard`
    );

    res.json({ ok: true, average });
  }
);

module.exports = router;
