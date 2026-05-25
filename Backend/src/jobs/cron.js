const cron = require("node-cron");
const Donation = require("../models/Donation");
const Delivery = require("../models/Delivery");
const User = require("../models/User");
const { notifyVolunteers } = require("./notifyPickups");
const { haversineMeters, coordsFromGeoPoint } = require("../utils/geo");
const { pushNotification } = require("../utils/notify");

async function spoilExpired(io) {
  const now = new Date();
  const candidates = await Donation.find({
    status: "IN_TRANSIT",
    expiry_time: { $lt: now, $ne: null },
  }).lean();

  for (const d of candidates) {
    const prev = await Donation.findOneAndUpdate(
      { _id: d._id, status: "IN_TRANSIT" },
      { $set: { status: "SPOILED" } },
      { new: false }
    ).lean();
    if (!prev || prev.status !== "IN_TRANSIT") continue;

    const del = await Delivery.findOneAndUpdate(
      { donation_id: d._id, status: "EN_ROUTE_NGO" },
      { $set: { status: "REVOKED_IDLE", updated_at: new Date() } },
      { new: false }
    ).lean();
    if (del) {
      io?.to(`user:${del.ngo_id}`).emit("donation_spoiled", { donationId: d._id });
      await pushNotification(del.ngo_id, "DONATION_SPOILED", "A delivery has spoiled before reaching you.", "/dashboard");
    }
  }
}

async function idleRevoke(io) {
  const fifteenAgo = new Date(Date.now() - 15 * 60 * 1000);
  const tenAgo = new Date(Date.now() - 10 * 60 * 1000);

  // 10-minute idle warning (not yet revoked)
  const warnCandidates = await Delivery.find({
    status: "ACCEPTED",
    claimed_at: { $lt: tenAgo, $gte: fifteenAgo },
    idle_warned: { $ne: true },
  }).lean();

  for (const del of warnCandidates) {
    await Delivery.updateOne({ _id: del._id }, { $set: { idle_warned: true } });
    io?.to(`user:${del.driver_id}`).emit("idle_warning", { donationId: del.donation_id });
    await pushNotification(del.driver_id, "IDLE_WARNING", "You have 5 minutes to reach the pickup before your delivery is revoked.", "/dashboard");
  }

  // 15-minute revoke
  const dels = await Delivery.find({
    status: "ACCEPTED",
    claimed_at: { $lt: fifteenAgo },
  }).lean();

  for (const del of dels) {
    const don = await Donation.findById(del.donation_id).lean();
    if (!don || don.status !== "CLAIMED" || !don.pickup_location) continue;

    let revoke = false;
    if (!del.driver_last_at) revoke = true;
    else if (del.driver_first_location && del.driver_last_location) {
      const p = coordsFromGeoPoint(don.pickup_location);
      const f = coordsFromGeoPoint(del.driver_first_location);
      const l = coordsFromGeoPoint(del.driver_last_location);
      if (p && f && l) {
        const df = haversineMeters(f.lng, f.lat, p.lng, p.lat);
        const dl = haversineMeters(l.lng, l.lat, p.lng, p.lat);
        if (dl >= df - 20) revoke = true;
      } else {
        revoke = true;
      }
    } else {
      revoke = true;
    }

    if (!revoke) continue;

    const uDel = await Delivery.findOneAndUpdate(
      { _id: del._id, status: "ACCEPTED" },
      { $set: { status: "REVOKED_IDLE", updated_at: new Date() } },
      { new: false }
    ).lean();
    if (!uDel || uDel.status !== "ACCEPTED") continue;

    const uDon = await Donation.findOneAndUpdate(
      { _id: don._id, status: "CLAIMED" },
      { $set: { status: "PENDING" } },
      { new: false }
    ).lean();
    if (!uDon || uDon.status !== "CLAIMED") continue;

    await User.updateOne({ _id: del.driver_id }, [
      { $set: { points: { $max: [0, { $add: ["$points", -10] }] } } },
    ]);

    notifyVolunteers(io, don._id, don.donor_id).catch((e) => console.error("notifyVolunteers", e));
    io?.to(`user:${del.driver_id}`).emit("delivery_revoked_idle", { donationId: don._id });
    await pushNotification(del.driver_id, "DELIVERY_REVOKED", "Your delivery was revoked due to inactivity. -10 points.", "/dashboard");
  }
}

async function updateStreaks() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today.getTime() - 86400000);

  // increment streak for users active yesterday
  await User.updateMany(
    { last_active_date: { $gte: yesterday, $lt: today } },
    { $inc: { streak_days: 1 }, $set: { last_active_date: today } }
  );
  // reset streak for users not active yesterday
  await User.updateMany(
    { last_active_date: { $lt: yesterday } },
    { $set: { streak_days: 0 } }
  );
}

async function resetWeeklyDeliveries() {
  await User.updateMany({ role: "VOLUNTEER" }, { $set: { weekly_deliveries: 0 } });
}

async function resetMonthlyPoints() {
  await User.updateMany({}, { $set: { monthly_points: 0 } });
}

async function incrementNgoUptimeDays() {
  await User.updateMany(
    { role: "NGO", kyc_status: "APPROVED", capacity_status: true },
    { $inc: { capacity_uptime_days: 1 } }
  );
}

function startCronJobs(io) {
  // Every minute — spoil + idle revoke
  cron.schedule("* * * * *", () => {
    spoilExpired(io).catch(console.error);
    idleRevoke(io).catch(console.error);
  });

  // Daily midnight — streak check
  cron.schedule("0 0 * * *", () => {
    updateStreaks().catch(console.error);
    incrementNgoUptimeDays().catch(console.error);
  });

  // Every Monday midnight — reset weekly deliveries
  cron.schedule("0 0 * * 1", () => {
    resetWeeklyDeliveries().catch(console.error);
  });

  // 1st of each month midnight — reset monthly points
  cron.schedule("0 0 1 * *", () => {
    resetMonthlyPoints().catch(console.error);
  });
}

module.exports = { startCronJobs, spoilExpired, idleRevoke };
