/**
 * Idempotent demo dataset for local UI/API simulation (MongoDB only).
 * Run: npm run seed:demo   (after npm run seed for admin)
 */
require("dotenv").config();
require("../models/Index");
const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const { connectMongo } = require("./connect");
const User = require("../models/User");
const Donation = require("../models/Donation");
const Delivery = require("../models/Delivery");
const Article = require("../models/Article");
const { hashQrToken } = require("../utils/cryptoQr");

const DEMO_PASSWORD = "demo123";
const DEMO_EMAILS = [
  "ngo1@demo.resqaahar.local",
  "donor1@demo.resqaahar.local",
  "volunteer1@demo.resqaahar.local",
];

/** Amritsar area — GeoJSON [lng, lat] */
const LOC = {
  ngo: { type: "Point", coordinates: [74.8723, 31.634] },
  donor: { type: "Point", coordinates: [74.8575, 31.6412] },
  volunteer: { type: "Point", coordinates: [74.864, 31.637] },
};

const PLACEHOLDER_JPEG_B64 =
  "/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAG8AP/Z";

function ensurePlaceholderImage() {
  const uploadsDir = path.join(__dirname, "..", "..", "uploads");
  const rel = "/uploads/seed-demo-food.jpg";
  const abs = path.join(uploadsDir, "seed-demo-food.jpg");
  if (!fs.existsSync(abs)) {
    fs.writeFileSync(abs, Buffer.from(PLACEHOLDER_JPEG_B64, "base64"));
  }
  return rel;
}

async function clearDemoData() {
  await Article.deleteMany({ slug: { $regex: /^demo-/ } });

  const users = await User.find({ email: { $in: DEMO_EMAILS } }).select("_id role email").lean();
  if (users.length === 0) return;

  const byEmail = Object.fromEntries(users.map((u) => [u.email, u]));
  const donorId = byEmail["donor1@demo.resqaahar.local"]?._id;
  const volId = byEmail["volunteer1@demo.resqaahar.local"]?._id;
  const ngoId = byEmail["ngo1@demo.resqaahar.local"]?._id;

  const donorDonationIds = donorId
    ? (await Donation.find({ donor_id: donorId }).select("_id").lean()).map((d) => d._id)
    : [];

  await Delivery.deleteMany({
    $or: [
      ...(donorDonationIds.length ? [{ donation_id: { $in: donorDonationIds } }] : []),
      ...(volId ? [{ driver_id: volId }] : []),
      ...(ngoId ? [{ ngo_id: ngoId }] : []),
    ],
  });

  if (donorId) await Donation.deleteMany({ donor_id: donorId });
  await User.deleteMany({ email: { $in: DEMO_EMAILS } });
  await Article.deleteMany({ slug: { $regex: /^demo-/ } });
}

async function run() {
  if (!process.env.MONGODB_URI) {
    console.error("MONGODB_URI missing");
    process.exit(1);
  }

  const imageUrl = ensurePlaceholderImage();
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);

  await connectMongo();
  await clearDemoData();

  const ngo = await User.create({
    role: "NGO",
    name: "Hope Shelter (Demo NGO)",
    email: DEMO_EMAILS[0],
    password_hash: hash,
    phone: "+919876543210",
    location: LOC.ngo,
    kyc_status: "APPROVED",
    capacity_status: true,
    max_capacity_kg: 500,
    current_inventory_kg: 85,
    points: 50,
  });

  const donor = await User.create({
    role: "DONOR",
    name: "Sunrise Bakery (Demo)",
    email: DEMO_EMAILS[1],
    password_hash: hash,
    phone: "+919811122233",
    location: LOC.donor,
    kyc_status: "APPROVED",
    points: 120,
  });

  const volunteer = await User.create({
    role: "VOLUNTEER",
    name: "Ravi (Demo Driver)",
    email: DEMO_EMAILS[2],
    password_hash: hash,
    phone: "+919855566677",
    location: LOC.volunteer,
    kyc_status: "APPROVED",
    points: 540,
  });

  const now = Date.now();
  const expiryDefault = new Date(now + 6 * 60 * 60 * 1000);

  const qr = {
    pendingA: "demo-qr-pending-a",
    pendingB: "demo-qr-pending-b",
    claimed: "demo-qr-claimed",
    transit: "demo-qr-transit",
    delivered: "demo-qr-delivered",
  };

  const aiSample = (label, kg) => ({
    items: [{ name: label, quantity_estimate: String(kg) }],
    requires_refrigeration: false,
    weight_kg: kg,
  });

  const [dPendingA, dPendingB, dClaimed, dTransit, dDelivered] = await Donation.create([
    {
      donor_id: donor._id,
      image_url: imageUrl,
      ai_payload: aiSample("Mixed bread trays", 12),
      requires_refrigeration: false,
      pickup_qr_hash: hashQrToken(qr.pendingA),
      status: "PENDING",
      expiry_time: expiryDefault,
      pickup_location: LOC.donor,
    },
    {
      donor_id: donor._id,
      image_url: imageUrl,
      ai_payload: aiSample("Vegetable parcels", 8),
      requires_refrigeration: false,
      pickup_qr_hash: hashQrToken(qr.pendingB),
      status: "PENDING",
      expiry_time: expiryDefault,
      pickup_location: LOC.donor,
    },
    {
      donor_id: donor._id,
      image_url: imageUrl,
      ai_payload: aiSample("Catering surplus", 15),
      requires_refrigeration: false,
      pickup_qr_hash: hashQrToken(qr.claimed),
      status: "CLAIMED",
      expiry_time: expiryDefault,
      pickup_location: LOC.donor,
    },
    {
      donor_id: donor._id,
      image_url: imageUrl,
      ai_payload: aiSample("Rice & dal pots", 20),
      requires_refrigeration: false,
      pickup_qr_hash: hashQrToken(qr.transit),
      status: "IN_TRANSIT",
      expiry_time: expiryDefault,
      pickup_location: LOC.donor,
    },
    {
      donor_id: donor._id,
      image_url: imageUrl,
      ai_payload: aiSample("Completed drop (history)", 10),
      requires_refrigeration: false,
      pickup_qr_hash: hashQrToken(qr.delivered),
      status: "DELIVERED",
      expiry_time: new Date(now - 86400000),
      pickup_location: LOC.donor,
      co2_saved: 25,
    },
  ]);

  const polylineDemo = [
    [LOC.volunteer.coordinates[0], LOC.volunteer.coordinates[1]],
    [LOC.donor.coordinates[0], LOC.donor.coordinates[1]],
    [LOC.ngo.coordinates[0], LOC.ngo.coordinates[1]],
  ];

  await Delivery.create([
    {
      donation_id: dClaimed._id,
      driver_id: volunteer._id,
      ngo_id: ngo._id,
      status: "ACCEPTED",
      claimed_at: new Date(now - 8 * 60 * 1000),
    },
    {
      donation_id: dTransit._id,
      driver_id: volunteer._id,
      ngo_id: ngo._id,
      status: "EN_ROUTE_NGO",
      dropoff_otp: "4242",
      route_polyline: polylineDemo,
      claimed_at: new Date(now - 45 * 60 * 1000),
      picked_up_at: new Date(now - 30 * 60 * 1000),
      driver_first_location: LOC.volunteer,
      driver_last_location: LOC.ngo,
      driver_last_at: new Date(now - 5 * 60 * 1000),
    },
    {
      donation_id: dDelivered._id,
      driver_id: volunteer._id,
      ngo_id: ngo._id,
      status: "COMPLETED",
      dropoff_otp: "8899",
      route_polyline: polylineDemo,
      claimed_at: new Date(now - 3 * 86400000),
      picked_up_at: new Date(now - 3 * 86400000 + 600000),
      delivered_at: new Date(now - 3 * 86400000 + 1200000),
    },
  ]);

  const articles = await Article.create([
    {
      title: "Demo: How food rescue works",
      slug: "demo-how-food-rescue-works",
      excerpt: "Short overview for the public site seed.",
      body: "This article was inserted by **npm run seed:demo**. Replace with real content in production.",
      category: "News",
      published: true,
      published_at: new Date(),
    },
    {
      title: "Demo: Impact in Amritsar",
      slug: "demo-impact-amritsar",
      excerpt: "Placeholder metrics and story.",
      body: "Volunteers and NGOs coordinate pickups using live listings and secure handoff. This is sample text only.",
      category: "Impact",
      published: true,
      published_at: new Date(now - 86400000),
    },
  ]);

  const deliveriesOut = await Delivery.find({
    donation_id: {
      $in: [dClaimed._id, dTransit._id, dDelivered._id],
    },
  })
    .sort({ created_at: 1 })
    .lean();

  const snapshot = {
    generated_at: new Date().toISOString(),
    password: DEMO_PASSWORD,
    users: {
      ngo: { id: ngo._id, email: ngo.email, name: ngo.name, role: ngo.role },
      donor: { id: donor._id, email: donor.email, name: donor.name, role: donor.role },
      volunteer: {
        id: volunteer._id,
        email: volunteer.email,
        name: volunteer.name,
        role: volunteer.role,
      },
    },
    donations: [
      {
        key: "pending_a",
        id: dPendingA._id,
        status: dPendingA.status,
        qr_raw: qr.pendingA,
        ai_label: "Mixed bread trays",
        weight_kg: 12,
      },
      {
        key: "pending_b",
        id: dPendingB._id,
        status: dPendingB.status,
        qr_raw: qr.pendingB,
        ai_label: "Vegetable parcels",
        weight_kg: 8,
      },
      {
        key: "claimed",
        id: dClaimed._id,
        status: dClaimed.status,
        qr_raw: qr.claimed,
        ai_label: "Catering surplus",
        weight_kg: 15,
      },
      {
        key: "in_transit",
        id: dTransit._id,
        status: dTransit.status,
        qr_raw: qr.transit,
        dropoff_otp: "4242",
        ai_label: "Rice & dal pots",
        weight_kg: 20,
      },
      {
        key: "delivered_history",
        id: dDelivered._id,
        status: dDelivered.status,
        qr_raw: qr.delivered,
        ai_label: "Completed drop (history)",
        weight_kg: 10,
        co2_saved: dDelivered.co2_saved,
      },
    ],
    deliveries: deliveriesOut.map((d) => ({
      id: d._id,
      donation_id: d.donation_id,
      driver_id: d.driver_id,
      ngo_id: d.ngo_id,
      status: d.status,
      dropoff_otp: d.dropoff_otp ?? null,
    })),
    articles: articles.map((a) => ({
      id: a._id,
      slug: a.slug,
      title: a.title,
    })),
    image_url: imageUrl,
  };

  const outPath = path.join(__dirname, "..", "..", "demo-seed-output.json");
  fs.writeFileSync(outPath, JSON.stringify(snapshot, null, 2), "utf8");

  console.log("\n--- Demo seed complete ---");
  console.log("Log in (password for all: %s):", DEMO_PASSWORD);
  console.log("  NGO:       %s", DEMO_EMAILS[0]);
  console.log("  Donor:     %s", DEMO_EMAILS[1]);
  console.log("  Volunteer: %s", DEMO_EMAILS[2]);
  console.log("\nPickup QR raw tokens (confirm-pickup / display):");
  console.log("  PENDING donation A id=%s  qr_raw=%s", dPendingA._id, qr.pendingA);
  console.log("  PENDING donation B id=%s  qr_raw=%s", dPendingB._id, qr.pendingB);
  console.log("  CLAIMED (accepted delivery) id=%s  qr_raw=%s", dClaimed._id, qr.claimed);
  console.log("  IN_TRANSIT id=%s  qr_raw=%s  dropoff_otp=%s", dTransit._id, qr.transit, "4242");
  console.log("  DELIVERED (history) id=%s", dDelivered._id);
  console.log("\nFull snapshot (IDs + assignments): %s", outPath);
  console.log("");
}

run()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => mongoose.disconnect().catch(() => {}));
