const express = require("express");
const multer = require("multer");
const cloudinaryStorage = require("../utils/cloudinaryStorage");
const User = require("../models/User");
const Donation = require("../models/Donation");
const Delivery = require("../models/Delivery");
const { authRequired } = require("../middleware/auth");
const { requireRole } = require("../middleware/requireRole");
const { hashQrToken, randomQrToken } = require("../utils/cryptoQr");
const { analyzeFoodImage } = require("../services/pythonClient");
const { notifyVolunteers } = require("../jobs/notifyPickups");
const { withId } = require("../utils/mongoDoc");
const { sendDonationReceived } = require("../services/email");

const router = express.Router();

const upload = multer({ storage: cloudinaryStorage("resqaahar/donations"), limits: { fileSize: 20 * 1024 * 1024 } });

router.post(
  "/donations",
  authRequired,
  requireRole("DONOR"),
  upload.single("image"),
  async (req, res) => {
    if (!req.file) return res.status(400).json({ error: "image required" });
    const io = req.app.get("io");
    const relUrl = req.file.path;
    const absPath = req.file.path;

    const py = await analyzeFoodImage(absPath);
    if (py.error) {
      return res.status(400).json({ error: py.error });
    }
    let ai = py.data;
    if (!ai) {
      ai = {
        items: [{ name: "Food donation", quantity_estimate: "see photo" }],
        requires_refrigeration: false,
        weight_kg: 1,
        expiry_time: null,
      };
    }

    const requiresRefrigeration = Boolean(ai.requires_refrigeration);
    let expiryTime = ai.expiry_time ? new Date(ai.expiry_time) : null;
    if (!expiryTime || Number.isNaN(expiryTime.getTime())) {
      expiryTime = new Date(Date.now() + 4 * 60 * 60 * 1000);
    }

    const rawQr = randomQrToken();
    const pickup_qr_hash = hashQrToken(rawQr);

    try {
      const donor = await User.findById(req.user.id).select("location").lean();
      if (!donor?.location) {
        return res
          .status(400)
          .json({ error: "Set your business location before listing food" });
      }

      const donation = await Donation.create({
        donor_id: req.user.id,
        image_url: relUrl,
        ai_payload: ai,
        requires_refrigeration: requiresRefrigeration,
        pickup_qr_hash,
        status: "PENDING",
        expiry_time: expiryTime,
        pickup_location: donor.location,
      });

      const dLean = donation.toObject();
      delete dLean.pickup_location;
      const payload = withId(dLean);

      notifyVolunteers(io, donation._id, req.user.id).catch((e) =>
        console.error("notifyVolunteers", e)
      );

      // email donor
      const donorUser = await User.findById(req.user.id).select("name email").lean();
      if (donorUser) sendDonationReceived(donorUser.email, donorUser.name, ai.items || []).catch(() => {});

      return res.status(201).json({
        donation: payload,
        pickup_qr_raw: rawQr,
      });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Could not create donation" });
    }
  }
);

router.get(
  "/donations/nearby",
  authRequired,
  requireRole("VOLUNTEER"),
  async (req, res) => {
    const me = await User.findById(req.user.id).select("location").lean();
    if (!me?.location) return res.status(400).json({ error: "Set your location first" });

    const rows = await Donation.aggregate([
      {
        $geoNear: {
          near: me.location,
          distanceField: "distance_m",
          spherical: true,
          query: { status: "PENDING", pickup_location: { $exists: true } },
          key: "pickup_location",
        },
      },
      { $match: { distance_m: { $lte: 3000 } } },
      { $sort: { distance_m: 1 } },
      {
        $lookup: {
          from: "users",
          localField: "donor_id",
          foreignField: "_id",
          as: "donor",
        },
      },
      { $unwind: "$donor" },
      {
        $project: {
          _id: 0,
          id: "$_id",
          ai_payload: 1,
          expiry_time: 1,
          status: 1,
          created_at: 1,
          donor_name: "$donor.name",
          distance_m: { $round: ["$distance_m", 0] },
        },
      },
    ]);

    res.json(rows);
  }
);

router.get(
  "/donations/mine",
  authRequired,
  requireRole("DONOR"),
  async (req, res) => {
    const donations = await Donation.find({ donor_id: req.user.id })
      .sort({ created_at: -1 })
      .limit(50)
      .lean();

    const ids = donations.map((d) => d._id);
    const latestByDonation = await Delivery.aggregate([
      { $match: { donation_id: { $in: ids } } },
      { $sort: { created_at: -1 } },
      {
        $group: {
          _id: "$donation_id",
          doc: { $first: "$$ROOT" },
        },
      },
    ]);
    const delMap = Object.fromEntries(latestByDonation.map((x) => [x._id, x.doc]));

    const driverIds = [...new Set(latestByDonation.map((x) => x.doc.driver_id))];
    const ngoIds = [...new Set(latestByDonation.map((x) => x.doc.ngo_id))];
    const users = await User.find({ _id: { $in: [...driverIds, ...ngoIds] } })
      .select("name")
      .lean();
    const nameById = Object.fromEntries(users.map((u) => [u._id, u.name]));

    const rows = donations.map((d) => {
      const del = delMap[d._id];
      const { _id, ...rest } = d;
      return {
        id: _id,
        ...rest,
        delivery_id: del?._id ?? null,
        driver_id: del?.driver_id ?? null,
        ngo_id: del?.ngo_id ?? null,
        delivery_status: del?.status ?? null,
        claimed_at: del?.claimed_at ?? null,
        picked_up_at: del?.picked_up_at ?? null,
        delivered_at: del?.delivered_at ?? null,
        driver_name: del?.driver_id ? nameById[del.driver_id] ?? null : null,
        ngo_name: del?.ngo_id ? nameById[del.ngo_id] ?? null : null,
      };
    });

    res.json(rows);
  }
);

router.post(
  "/donations/:id/regenerate-pickup-qr",
  authRequired,
  requireRole("DONOR"),
  async (req, res) => {
    const donationId = req.params.id;
    const d = await Donation.findOne({ _id: donationId, donor_id: req.user.id });
    if (!d) return res.status(404).json({ error: "Donation not found" });
    if (!["PENDING", "CLAIMED"].includes(d.status)) {
      return res.status(400).json({ error: "Pickup QR is only available before pickup starts" });
    }

    const rawQr = randomQrToken();
    d.pickup_qr_hash = hashQrToken(rawQr);
    await d.save();
    return res.json({ pickup_qr_raw: rawQr });
  }
);

router.post(
  "/donations/:id/claim",
  authRequired,
  requireRole("VOLUNTEER"),
  async (req, res) => {
    const { ngo_id } = req.body || {};
    if (!ngo_id) return res.status(400).json({ error: "ngo_id required" });
    const donationId = req.params.id;

    const busy = await Delivery.findOne({
      driver_id: req.user.id,
      status: "EN_ROUTE_NGO",
    }).lean();
    if (busy) {
      return res.status(409).json({
        error: "Complete your in-transit delivery before claiming another pickup",
      });
    }

    const ngo = await User.findById(ngo_id).lean();
    if (!ngo || ngo.role !== "NGO") {
      return res.status(404).json({ error: "NGO not found" });
    }
    if (ngo.kyc_status !== "APPROVED" || !ngo.capacity_status) {
      return res.status(400).json({ error: "NGO cannot receive this pickup" });
    }

    const d = await Donation.findOneAndUpdate(
      { _id: donationId, status: "PENDING" },
      { $set: { status: "CLAIMED" } },
      { new: true }
    ).lean();

    if (!d) {
      const exists = await Donation.findById(donationId).lean();
      if (!exists) return res.status(404).json({ error: "Donation not found" });
      return res.status(409).json({ error: "Another driver claimed this" });
    }

    try {
      const delivery = await Delivery.create({
        donation_id: donationId,
        driver_id: req.user.id,
        ngo_id,
        status: "ACCEPTED",
      });
      res.status(201).json({
        delivery: withId(delivery.toObject()),
        donation: withId({ ...d, status: "CLAIMED" }),
      });
    } catch (e) {
      await Donation.updateOne({ _id: donationId }, { $set: { status: "PENDING" } });
      console.error(e);
      res.status(500).json({ error: "Claim failed" });
    }
  }
);

router.post(
  "/donations/:id/confirm-pickup",
  authRequired,
  requireRole("VOLUNTEER"),
  async (req, res) => {
    const { qr_raw } = req.body || {};
    if (!qr_raw) return res.status(400).json({ error: "qr_raw required" });
    const hash = hashQrToken(String(qr_raw));

    const d = await Donation.findById(req.params.id);
    if (!d) return res.status(404).json({ error: "Not found" });
    if (d.pickup_qr_hash !== hash) return res.status(400).json({ error: "Invalid pickup QR" });

    const del = await Delivery.findOne({ donation_id: d._id, driver_id: req.user.id }).sort({
      created_at: -1,
    });
    if (!del) return res.status(403).json({ error: "No active delivery for you" });
    if (del.status !== "ACCEPTED") return res.status(400).json({ error: "Pickup already confirmed" });

    let route_polyline = null;
    try {
      const { computeRoute } = require("../services/pythonClient");
      const pickup = d.pickup_location?.coordinates;
      const ngoRow = await User.findById(del.ngo_id).select("location").lean();
      const driverLoc = await User.findById(req.user.id).select("location").lean();
      if (pickup?.length >= 2 && ngoRow?.location?.coordinates && driverLoc?.location?.coordinates) {
        const [pLng, pLat] = pickup;
        const [nLng, nLat] = ngoRow.location.coordinates;
        const [dLng, dLat] = driverLoc.location.coordinates;
        const rt = await computeRoute({
          start: { lat: dLat, lng: dLng },
          stops: [{ lat: pLat, lng: pLng }],
          end: { lat: nLat, lng: nLng },
        });
        route_polyline = rt.polyline || null;
      }
    } catch (_) {
      route_polyline = null;
    }

    del.status = "EN_ROUTE_NGO";
    del.picked_up_at = new Date();
    if (route_polyline) del.route_polyline = route_polyline;
    del.updated_at = new Date();
    await del.save();

    d.status = "IN_TRANSIT";
    await d.save();

    const io = req.app.get("io");
    io?.to(`user:${del.ngo_id}`).emit("pickup_en_route", { donationId: d._id });
    res.json({ ok: true, route_polyline });
  }
);

router.post(
  "/donations/:id/cancel",
  authRequired,
  requireRole("DONOR"),
  async (req, res) => {
    const io = req.app.get("io");
    const d = await Donation.findOne({
      _id: req.params.id,
      donor_id: req.user.id,
    });
    if (!d) return res.status(404).json({ error: "Donation not found" });
    if (d.status === "DELIVERED" || d.status === "CANCELLED") {
      return res.status(400).json({ error: "Cannot cancel this donation" });
    }

    const del = await Delivery.findOne({ donation_id: d._id }).sort({ created_at: -1 });
    const withinGrace = (Date.now() - new Date(d.created_at).getTime()) < 5 * 60_000;
    let penalize = false;
    let driverId = null;
    if (del) {
      const st = del.status;
      if (st === "ACCEPTED" || st === "EN_ROUTE_NGO") {
        penalize = !withinGrace;
        driverId = del.driver_id;
        del.status = "REVOKED_IDLE";
        del.updated_at = new Date();
        await del.save();
      }
    }

    d.status = "CANCELLED";
    await d.save();

    if (penalize) {
      await User.updateOne({ _id: req.user.id }, [
        { $set: { points: { $max: [0, { $add: ["$points", -15] }] } } },
      ]);
    }

    if (driverId) {
      io?.to(`user:${driverId}`).emit("donation_cancelled", { donationId: d._id });
    }
    res.json({ ok: true, donor_penalty_applied: penalize });
  }
);

module.exports = router;
