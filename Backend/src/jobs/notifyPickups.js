const User = require("../models/User");
const Donation = require("../models/Donation");
const { volunteerBadgeFromPoints } = require("../utils/gamification");
const { haversineMeters, coordsFromGeoPoint } = require("../utils/geo");

async function notifyVolunteers(io, donationId, donorUserId) {
  if (!io) return;
  try {
    const d = await Donation.findById(donationId).lean();
    if (!d?.pickup_location) return;

    const volunteers = await User.find({
      role: "VOLUNTEER",
      _id: { $ne: donorUserId },
      location: {
        $near: {
          $geometry: d.pickup_location,
          $maxDistance: 3000,
        },
      },
    })
      .select("points location")
      .lean();

    const pickupC = coordsFromGeoPoint(d.pickup_location);

    const donor = await User.findById(d.donor_id).select("name").lean();
    const donorName = donor?.name ?? "Donor";

    for (const row of volunteers) {
      const { earlyMs } = volunteerBadgeFromPoints(row.points);
      const vc = coordsFromGeoPoint(row.location);
      let distance_m = 0;
      if (pickupC && vc) {
        distance_m = Math.round(
          haversineMeters(vc.lng, vc.lat, pickupC.lng, pickupC.lat)
        );
      }
      const payload = {
        donationId: d._id,
        donorName,
        ai_payload: d.ai_payload,
        expiry_time: d.expiry_time,
        distance_m,
      };
      const emit = () => io.to(`user:${row._id}`).emit("new_pickup", payload);
      if (earlyMs === 0) emit();
      else setTimeout(emit, earlyMs);
    }
  } catch (e) {
    console.error("notifyVolunteers", e);
  }
}

module.exports = { notifyVolunteers };
