/**
 * ============================================================
 *  ResQaahar — BULK SIMULATION SEED
 *  Run:  npm run seed:bulk
 *
 *  Creates a full simulated dataset:
 *    - 1 Admin  (from .env)
 *    - 3 NGOs   (all APPROVED, varying capacity)
 *    - 5 Donors (with histories spanning 3 months)
 *    - 4 Volunteers (varying points / ranks)
 *    - 1 Pending-KYC NGO
 *    - 20 Donations (every status represented)
 *    - 15 Deliveries (every status represented)
 *    - 6 Articles (published + draft)
 *
 *  All bulk accounts use password: Bulk@2024!
 *  Safe to re-run: clears previous bulk data first.
 *  Outputs: Backend/bulk-seed-output.json
 * ============================================================
 */

require("dotenv").config();
require("../models/Index");

const fs   = require("fs");
const path = require("path");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const { connectMongo } = require("./connect");

const User     = require("../models/User");
const Donation = require("../models/Donation");
const Delivery = require("../models/Delivery");
const Article  = require("../models/Article");
const { hashQrToken } = require("../utils/cryptoQr");

// ── Constants ────────────────────────────────────────────────
const BULK_PASSWORD = "Bulk@2024!";
const BULK_TAG      = "@bulk.resqaahar.local";

// Identify all bulk rows by this email suffix so we can wipe & re-seed
const isBulk = { email: { $regex: /bulk\.resqaahar\.local$/ } };

// ── Amritsar-area GeoJSON points [lng, lat] ──────────────────
const LOCS = {
  // NGOs
  ngo1:  { type: "Point", coordinates: [74.8723, 31.6340] }, // Golden Temple area
  ngo2:  { type: "Point", coordinates: [74.9123, 31.6500] }, // Majitha road
  ngo3:  { type: "Point", coordinates: [74.8350, 31.6180] }, // Ranjit Avenue
  ngoPending: { type: "Point", coordinates: [74.8900, 31.6450] },

  // Donors (bakeries / restaurants)
  donor1: { type: "Point", coordinates: [74.8575, 31.6412] }, // Hall Bazaar
  donor2: { type: "Point", coordinates: [74.8700, 31.6490] }, // Lawrence Road
  donor3: { type: "Point", coordinates: [74.8810, 31.6350] }, // Katra Jaimal Singh
  donor4: { type: "Point", coordinates: [74.8460, 31.6300] }, // Model Town
  donor5: { type: "Point", coordinates: [74.8650, 31.6250] }, // Green Avenue

  // Volunteers
  vol1: { type: "Point", coordinates: [74.8640, 31.6370] },
  vol2: { type: "Point", coordinates: [74.8720, 31.6430] },
  vol3: { type: "Point", coordinates: [74.8550, 31.6280] },
  vol4: { type: "Point", coordinates: [74.8890, 31.6520] },
};

// ── Minimal 1×1 placeholder JPEG (base64) ────────────────────
const PLACEHOLDER_B64 =
  "/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDB" +
  "kSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAAR" +
  "CAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAA" +
  "AAAAAAAAAAAAAP/EABUBAQEAAAAAAAAAAAAAAAAAAAAF/8QAFBEBAAAAAAAAAAAAA" +
  "AAAAAAAAP/aAAwDAQACEQMRAD8AJQAB/9k=";

function ensurePlaceholder() {
  const dir = path.join(__dirname, "..", "..", "uploads");
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const abs = path.join(dir, "bulk-placeholder.jpg");
  if (!fs.existsSync(abs))
    fs.writeFileSync(abs, Buffer.from(PLACEHOLDER_B64, "base64"));
  return "/uploads/bulk-placeholder.jpg";
}

// ── QR token helper ───────────────────────────────────────────
function qrPair(label) {
  const raw  = `bulk-qr-${label}-${crypto.randomBytes(4).toString("hex")}`;
  const hash = hashQrToken(raw);
  return { raw, hash };
}

// ── AI payload factory ────────────────────────────────────────
function ai(name, kg, cold = false) {
  return {
    items: [{ name, quantity_estimate: String(kg) }],
    requires_refrigeration: cold,
    weight_kg: kg,
  };
}

// ── Time helpers (ms offset from now) ────────────────────────
const now = Date.now();
const ago  = (ms) => new Date(now - ms);
const mins = (n)  => n * 60_000;
const hrs  = (n)  => n * 3_600_000;
const days = (n)  => n * 86_400_000;

// ── Clear previous bulk data ──────────────────────────────────
async function clearBulk() {
  console.log("[bulk] Clearing previous bulk data...");

  await Article.deleteMany({ slug: { $regex: /^bulk-/ } });

  const users = await User.find(isBulk).select("_id").lean();
  const ids   = users.map((u) => u._id);

  if (ids.length === 0) return;

  const donIds = (
    await Donation.find({ donor_id: { $in: ids } }).select("_id").lean()
  ).map((d) => d._id);

  await Delivery.deleteMany({
    $or: [
      ...(donIds.length ? [{ donation_id: { $in: donIds } }] : []),
      { driver_id: { $in: ids } },
      { ngo_id:    { $in: ids } },
    ],
  });

  await Donation.deleteMany({ donor_id: { $in: ids } });
  await User.deleteMany({ _id: { $in: ids } });

  console.log("[bulk] Cleared.");
}

// ── Main ──────────────────────────────────────────────────────
async function run() {
  if (!process.env.MONGODB_URI) {
    console.error("MONGODB_URI missing. Set it in Backend/.env");
    process.exit(1);
  }

  const imgUrl = ensurePlaceholder();
  const hash   = await bcrypt.hash(BULK_PASSWORD, 10);

  await connectMongo();
  await clearBulk();

  // ── 1. NGOs ────────────────────────────────────────────────
  console.log("[bulk] Creating NGOs...");

  const ngo1 = await User.create({
    role: "NGO", name: "Hope Shelter Amritsar",
    email: `ngo-hope${BULK_TAG}`, password_hash: hash,
    phone: "+919876540001", location: LOCS.ngo1,
    kyc_status: "APPROVED", capacity_status: true,
    max_capacity_kg: 600, current_inventory_kg: 120,
    points: 0,
  });

  const ngo2 = await User.create({
    role: "NGO", name: "Annadaan Centre",
    email: `ngo-annadaan${BULK_TAG}`, password_hash: hash,
    phone: "+919876540002", location: LOCS.ngo2,
    kyc_status: "APPROVED", capacity_status: true,
    max_capacity_kg: 300, current_inventory_kg: 240,
    points: 0,
  });

  const ngo3 = await User.create({
    role: "NGO", name: "Roti Boti Foundation",
    email: `ngo-rotiboti${BULK_TAG}`, password_hash: hash,
    phone: "+919876540003", location: LOCS.ngo3,
    kyc_status: "APPROVED", capacity_status: false,  // FULL — circuit breaker ON
    max_capacity_kg: 400, current_inventory_kg: 400,
    points: 0,
  });

  const ngoPending = await User.create({
    role: "NGO", name: "New Light NGO (Awaiting KYC)",
    email: `ngo-pending${BULK_TAG}`, password_hash: hash,
    phone: "+919876540004", location: LOCS.ngoPending,
    kyc_status: "PENDING", capacity_status: true,
    max_capacity_kg: 200, current_inventory_kg: 0,
    points: 0,
  });

  // ── 2. Donors ──────────────────────────────────────────────
  console.log("[bulk] Creating Donors...");

  const donor1 = await User.create({
    role: "DONOR", name: "Sunrise Bakery",
    email: `donor-sunrise${BULK_TAG}`, password_hash: hash,
    phone: "+919876541001", location: LOCS.donor1,
    kyc_status: "APPROVED", points: 190, // Silver Maha-Annadata
  });

  const donor2 = await User.create({
    role: "DONOR", name: "Golden Dhaba",
    email: `donor-golden${BULK_TAG}`, password_hash: hash,
    phone: "+919876541002", location: LOCS.donor2,
    kyc_status: "APPROVED", points: 60,  // Bronze Annadata
  });

  const donor3 = await User.create({
    role: "DONOR", name: "Heritage Hotel Kitchen",
    email: `donor-heritage${BULK_TAG}`, password_hash: hash,
    phone: "+919876541003", location: LOCS.donor3,
    kyc_status: "APPROVED", points: 530, // Gold Sustenance Partner
  });

  const donor4 = await User.create({
    role: "DONOR", name: "Star Sweet House",
    email: `donor-starsweet${BULK_TAG}`, password_hash: hash,
    phone: "+919876541004", location: LOCS.donor4,
    kyc_status: "APPROVED", points: 10,  // Bronze Annadata (new)
  });

  const donor5 = await User.create({
    role: "DONOR", name: "Punjabi Tadka Restaurant",
    email: `donor-tadka${BULK_TAG}`, password_hash: hash,
    phone: "+919876541005", location: LOCS.donor5,
    kyc_status: "APPROVED", points: 320, // Silver Maha-Annadata
  });

  // ── 3. Volunteers ──────────────────────────────────────────
  console.log("[bulk] Creating Volunteers...");

  const vol1 = await User.create({
    role: "VOLUNTEER", name: "Ravi Kumar",
    email: `vol-ravi${BULK_TAG}`, password_hash: hash,
    phone: "+919876542001", location: LOCS.vol1,
    kyc_status: "APPROVED", points: 620, // Gold Golden Courier
  });

  const vol2 = await User.create({
    role: "VOLUNTEER", name: "Simran Kaur",
    email: `vol-simran${BULK_TAG}`, password_hash: hash,
    phone: "+919876542002", location: LOCS.vol2,
    kyc_status: "APPROVED", points: 145, // Silver ResQaahar Vanguard
  });

  const vol3 = await User.create({
    role: "VOLUNTEER", name: "Gurpreet Singh",
    email: `vol-gurpreet${BULK_TAG}`, password_hash: hash,
    phone: "+919876542003", location: LOCS.vol3,
    kyc_status: "APPROVED", points: 40,  // Bronze Community Rider
  });

  const vol4 = await User.create({
    role: "VOLUNTEER", name: "Manpreet Dhillon",
    email: `vol-manpreet${BULK_TAG}`, password_hash: hash,
    phone: "+919876542004", location: LOCS.vol4,
    kyc_status: "APPROVED", points: 80,  // Bronze Community Rider (near threshold)
  });

  // ── 4. Donations ───────────────────────────────────────────
  console.log("[bulk] Creating Donations...");

  const makeDon = (donorId, loc, aiPayload, status, qrRaw, expOffset, extra = {}) => ({
    donor_id: donorId,
    image_url: imgUrl,
    ai_payload: aiPayload,
    requires_refrigeration: aiPayload.requires_refrigeration,
    pickup_qr_hash: hashQrToken(qrRaw),
    status,
    expiry_time: new Date(now + expOffset),
    pickup_location: loc,
    ...extra,
  });

  // --- PENDING (immediately claimable) ---
  const qA = qrPair("pending-sunrise-bread");
  const qB = qrPair("pending-golden-butter");
  const qC = qrPair("pending-heritage-biryani");
  const qD = qrPair("pending-star-mithai");
  const qE = qrPair("pending-tadka-dal");

  // --- CLAIMED (delivery accepted, not yet picked up) ---
  const qF = qrPair("claimed-sunrise-curry");
  const qG = qrPair("claimed-golden-rice");

  // --- IN_TRANSIT (QR scanned, en-route) ---
  const qH = qrPair("transit-heritage-dal");
  const qI = qrPair("transit-tadka-roti");

  // --- DELIVERED (historical) ---
  const qJ = qrPair("hist-1"); const qK = qrPair("hist-2");
  const qL = qrPair("hist-3"); const qM = qrPair("hist-4");
  const qN = qrPair("hist-5"); const qO = qrPair("hist-6");

  // --- CANCELLED / SPOILED ---
  const qP = qrPair("cancel-1");
  const qQ = qrPair("spoiled-1");

  const donationsInput = [
    // PENDING x5
    makeDon(donor1._id, LOCS.donor1, ai("Mixed bread trays", 14), "PENDING", qA.raw, hrs(6)),
    makeDon(donor2._id, LOCS.donor2, ai("Butter chicken curry", 10, true), "PENDING", qB.raw, hrs(4)),
    makeDon(donor3._id, LOCS.donor3, ai("Leftover biryani", 22), "PENDING", qC.raw, hrs(5)),
    makeDon(donor4._id, LOCS.donor4, ai("Assorted mithai (sweets)", 8), "PENDING", qD.raw, hrs(8)),
    makeDon(donor5._id, LOCS.donor5, ai("Dal makhani vats", 18), "PENDING", qE.raw, hrs(3)),

    // CLAIMED x2
    makeDon(donor1._id, LOCS.donor1, ai("Sarson da saag + makki roti", 12), "CLAIMED", qF.raw, hrs(4)),
    makeDon(donor2._id, LOCS.donor2, ai("Steamed rice trays", 9), "CLAIMED", qG.raw, hrs(5)),

    // IN_TRANSIT x2
    makeDon(donor3._id, LOCS.donor3, ai("Dal tadka + naan packs", 16), "IN_TRANSIT", qH.raw, hrs(2)),
    makeDon(donor5._id, LOCS.donor5, ai("Palak paneer + roti", 11), "IN_TRANSIT", qI.raw, hrs(1)),

    // DELIVERED (history — 3 months back)
    makeDon(donor1._id, LOCS.donor1, ai("Bread + jam packs", 10), "DELIVERED", qJ.raw, -days(1), { co2_saved: 25 }),
    makeDon(donor2._id, LOCS.donor2, ai("Langar prasad", 25), "DELIVERED", qK.raw, -days(2), { co2_saved: 62.5 }),
    makeDon(donor3._id, LOCS.donor3, ai("Hotel buffet surplus", 30), "DELIVERED", qL.raw, -days(5), { co2_saved: 75 }),
    makeDon(donor1._id, LOCS.donor1, ai("Cakes & pastries", 7), "DELIVERED", qM.raw, -days(10), { co2_saved: 17.5 }),
    makeDon(donor4._id, LOCS.donor4, ai("Samosa + chutney batch", 5), "DELIVERED", qN.raw, -days(15), { co2_saved: 12.5 }),
    makeDon(donor5._id, LOCS.donor5, ai("Restaurant daily surplus", 20), "DELIVERED", qO.raw, -days(20), { co2_saved: 50 }),

    // CANCELLED (donor cancelled)
    makeDon(donor4._id, LOCS.donor4, ai("Cancelled — sweets batch", 4), "CANCELLED", qP.raw, -days(3)),

    // SPOILED (expired in transit)
    makeDon(donor2._id, LOCS.donor2, ai("Refrigerated items — spoiled", 6, true), "SPOILED", qQ.raw, -hrs(2)),
  ];

  const donations = await Donation.create(donationsInput);

  // Map by their position in the input array
  const [
    dPendA, dPendB, dPendC, dPendD, dPendE,
    dClaimF, dClaimG,
    dTransH, dTransI,
    dHistJ, dHistK, dHistL, dHistM, dHistN, dHistO,
    dCancel, dSpoiled,
  ] = donations;

  // ── 5. Deliveries ──────────────────────────────────────────
  console.log("[bulk] Creating Deliveries...");

  const poly = (vol, don, ngo) => [
    [vol.coordinates[1], vol.coordinates[0]],
    [don.coordinates[1], don.coordinates[0]],
    [ngo.coordinates[1], ngo.coordinates[0]],
  ];

  await Delivery.create([
    // CLAIMED donations → ACCEPTED deliveries
    {
      donation_id: dClaimF._id, driver_id: vol1._id, ngo_id: ngo1._id,
      status: "ACCEPTED",
      claimed_at: ago(mins(5)),
    },
    {
      donation_id: dClaimG._id, driver_id: vol2._id, ngo_id: ngo2._id,
      status: "ACCEPTED",
      claimed_at: ago(mins(12)),
    },

    // IN_TRANSIT donations → EN_ROUTE_NGO deliveries (with OTP)
    {
      donation_id: dTransH._id, driver_id: vol3._id, ngo_id: ngo1._id,
      status: "EN_ROUTE_NGO",
      dropoff_otp: "7391",
      route_polyline: poly(LOCS.vol3, LOCS.donor3, LOCS.ngo1),
      claimed_at: ago(hrs(1)),
      picked_up_at: ago(mins(40)),
      driver_first_location: LOCS.vol3,
      driver_last_location: { type: "Point", coordinates: [74.861, 31.635] },
      driver_last_at: ago(mins(3)),
    },
    {
      donation_id: dTransI._id, driver_id: vol4._id, ngo_id: ngo2._id,
      status: "EN_ROUTE_NGO",
      dropoff_otp: "2048",
      route_polyline: poly(LOCS.vol4, LOCS.donor5, LOCS.ngo2),
      claimed_at: ago(mins(55)),
      picked_up_at: ago(mins(30)),
      driver_first_location: LOCS.vol4,
      driver_last_location: { type: "Point", coordinates: [74.902, 31.648] },
      driver_last_at: ago(mins(2)),
    },

    // Historical COMPLETED deliveries (match DELIVERED donations)
    {
      donation_id: dHistJ._id, driver_id: vol1._id, ngo_id: ngo1._id,
      status: "COMPLETED",
      dropoff_otp: "1121",
      route_polyline: poly(LOCS.vol1, LOCS.donor1, LOCS.ngo1),
      claimed_at: ago(days(1) + hrs(2)),
      picked_up_at: ago(days(1) + mins(90)),
      delivered_at: ago(days(1) + mins(30)),
    },
    {
      donation_id: dHistK._id, driver_id: vol2._id, ngo_id: ngo1._id,
      status: "COMPLETED",
      dropoff_otp: "3344",
      route_polyline: poly(LOCS.vol2, LOCS.donor2, LOCS.ngo1),
      claimed_at: ago(days(2) + hrs(3)),
      picked_up_at: ago(days(2) + hrs(2) + mins(30)),
      delivered_at: ago(days(2) + hrs(2)),
    },
    {
      donation_id: dHistL._id, driver_id: vol1._id, ngo_id: ngo2._id,
      status: "COMPLETED",
      dropoff_otp: "5566",
      route_polyline: poly(LOCS.vol1, LOCS.donor3, LOCS.ngo2),
      claimed_at: ago(days(5) + hrs(4)),
      picked_up_at: ago(days(5) + hrs(3)),
      delivered_at: ago(days(5) + hrs(2) + mins(30)),
    },
    {
      donation_id: dHistM._id, driver_id: vol3._id, ngo_id: ngo1._id,
      status: "COMPLETED",
      dropoff_otp: "7788",
      route_polyline: poly(LOCS.vol3, LOCS.donor1, LOCS.ngo1),
      claimed_at: ago(days(10) + hrs(1)),
      picked_up_at: ago(days(10) + mins(40)),
      delivered_at: ago(days(10) + mins(10)),
    },
    {
      donation_id: dHistN._id, driver_id: vol4._id, ngo_id: ngo3._id,
      status: "COMPLETED",
      dropoff_otp: "9900",
      route_polyline: poly(LOCS.vol4, LOCS.donor4, LOCS.ngo3),
      claimed_at: ago(days(15) + hrs(2)),
      picked_up_at: ago(days(15) + hrs(1) + mins(20)),
      delivered_at: ago(days(15) + hrs(1)),
    },
    {
      donation_id: dHistO._id, driver_id: vol2._id, ngo_id: ngo2._id,
      status: "COMPLETED",
      dropoff_otp: "1234",
      route_polyline: poly(LOCS.vol2, LOCS.donor5, LOCS.ngo2),
      claimed_at: ago(days(20) + hrs(3)),
      picked_up_at: ago(days(20) + hrs(2)),
      delivered_at: ago(days(20) + hrs(1) + mins(30)),
    },

    // REVOKED_IDLE (vol3 was too slow once)
    {
      donation_id: dCancel._id, driver_id: vol3._id, ngo_id: ngo1._id,
      status: "REVOKED_IDLE",
      claimed_at: ago(days(3) + hrs(2)),
    },

    // Spoiled delivery
    {
      donation_id: dSpoiled._id, driver_id: vol4._id, ngo_id: ngo2._id,
      status: "REVOKED_IDLE",
      claimed_at: ago(hrs(5)),
      picked_up_at: ago(hrs(4)),
      driver_first_location: LOCS.vol4,
      driver_last_location: LOCS.vol4,
      driver_last_at: ago(hrs(3)),
    },
  ]);

  // ── 6. Articles ────────────────────────────────────────────
  console.log("[bulk] Creating Articles...");

  const articles = await Article.create([
    {
      title: "How ResQaahar is Fighting Food Waste in Amritsar",
      slug: "bulk-fighting-food-waste-amritsar",
      excerpt: "Discover how our platform connects surplus food from local businesses with those who need it most.",
      body: "Every day, thousands of kilograms of food are wasted across restaurants, bakeries, and catering businesses in Amritsar. ResQaahar bridges this gap by enabling real-time, verified food rescue operations powered by AI and community volunteers.",
      category: "Impact",
      published: true,
      published_at: ago(days(2)),
    },
    {
      title: "Meet the Golden Couriers: Our Top Volunteer Drivers",
      slug: "bulk-golden-couriers-volunteers",
      excerpt: "A spotlight on the volunteers earning the Gold rank through consistent, verified deliveries.",
      body: "Ravi Kumar started driving food donations six months ago with just a bicycle and a desire to help. Today he holds the Golden Courier rank with over 620 points. 'Every delivery feels like a full circle,' he says.",
      category: "Community",
      published: true,
      published_at: ago(days(5)),
    },
    {
      title: "Understanding EXIF Liveness Checks in Food Rescue Tech",
      slug: "bulk-exif-liveness-check-explainer",
      excerpt: "Why we verify photo metadata before accepting a food donation listing — and how it prevents fraud.",
      body: "Our Compute service automatically examines the EXIF metadata of every food photo submitted. This ensures images are taken live (not from a gallery or the internet), protecting the integrity of every listing on the platform.",
      category: "Technology",
      published: true,
      published_at: ago(days(8)),
    },
    {
      title: "NGO Spotlight: Hope Shelter's Journey to Zero Hunger",
      slug: "bulk-hope-shelter-ngo-spotlight",
      excerpt: "How Hope Shelter Amritsar went from manual food collection to a fully digitised supply chain.",
      body: "Before joining ResQaahar, Hope Shelter managed food inflows via phone calls and spreadsheets. Now with the ResQaahar dashboard, they track incoming deliveries in real time, receive drop-off OTPs automatically, and monitor their storage capacity.",
      category: "NGO Stories",
      published: true,
      published_at: ago(days(12)),
    },
    {
      title: "CO₂ Impact: How Food Rescue Reduces Carbon Emissions",
      slug: "bulk-co2-impact-food-rescue",
      excerpt: "Every kilogram of food rescued prevents approximately 2.5 kg of CO₂ equivalent emissions.",
      body: "When organic food decomposes in landfills, it generates methane — a greenhouse gas 25 times more potent than CO₂. By diverting food waste to those in need, ResQaahar prevents this emission while nourishing communities.",
      category: "Environment",
      published: true,
      published_at: ago(days(18)),
    },
    {
      // Draft — not published yet
      title: "DRAFT: Upcoming Batch Routing Feature Explained",
      slug: "bulk-draft-batch-routing",
      excerpt: "An internal preview of our new multi-stop routing feature for volunteers.",
      body: "Volunteers handling multiple pickups for the same NGO can now plan a combined route using the batch-route API. The system uses a TSP solver to minimise total travel distance across all pickup stops.",
      category: "Technology",
      published: false,
    },
  ]);

  // ── 7. Build output snapshot ───────────────────────────────
  console.log("[bulk] Building output snapshot...");

  const deliveries = await Delivery.find({
    donation_id: { $in: donations.map((d) => d._id) },
  }).lean();

  const snapshot = {
    generated_at: new Date().toISOString(),
    password: BULK_PASSWORD,
    note: "All accounts use password: Bulk@2024! — safe to re-run, previous bulk rows are cleared first.",

    admin: {
      email: process.env.ADMIN_EMAIL || "admin@resqaahar.local",
      password: process.env.ADMIN_PASSWORD || "admin123",
      note: "Created by npm run seed (not this script)",
    },

    ngos: [
      { id: ngo1._id, email: ngo1.email, name: ngo1.name, kyc: "APPROVED", capacity: "120/600 kg", accepting: true },
      { id: ngo2._id, email: ngo2.email, name: ngo2.name, kyc: "APPROVED", capacity: "240/300 kg", accepting: true },
      { id: ngo3._id, email: ngo3.email, name: ngo3.name, kyc: "APPROVED", capacity: "400/400 kg", accepting: false, note: "Circuit breaker ON — storage full" },
      { id: ngoPending._id, email: ngoPending.email, name: ngoPending.name, kyc: "PENDING", capacity: "0/200 kg", accepting: true },
    ],

    donors: [
      { id: donor1._id, email: donor1.email, name: donor1.name, points: 190, rank: "Silver — Maha-Annadata" },
      { id: donor2._id, email: donor2.email, name: donor2.name, points: 60, rank: "Bronze — Annadata" },
      { id: donor3._id, email: donor3.email, name: donor3.name, points: 530, rank: "Gold — Sustenance Partner" },
      { id: donor4._id, email: donor4.email, name: donor4.name, points: 10, rank: "Bronze — Annadata (new)" },
      { id: donor5._id, email: donor5.email, name: donor5.name, points: 320, rank: "Silver — Maha-Annadata" },
    ],

    volunteers: [
      { id: vol1._id, email: vol1.email, name: vol1.name, points: 620, rank: "Gold — Golden Courier" },
      { id: vol2._id, email: vol2.email, name: vol2.name, points: 145, rank: "Silver — ResQaahar Vanguard" },
      { id: vol3._id, email: vol3.email, name: vol3.name, points: 40, rank: "Bronze — Community Rider" },
      { id: vol4._id, email: vol4.email, name: vol4.name, points: 80, rank: "Bronze — Community Rider" },
    ],

    donations: donations.map((d, i) => ({
      index: i,
      id: d._id,
      donor_id: d.donor_id,
      status: d.status,
      ai_label: d.ai_payload?.items?.[0]?.name,
      weight_kg: d.ai_payload?.weight_kg,
      requires_refrigeration: d.requires_refrigeration,
      expiry_time: d.expiry_time,
      co2_saved: d.co2_saved ?? null,
    })),

    qr_tokens: [
      { label: "PENDING — bread trays (donor1)", raw: qA.raw },
      { label: "PENDING — butter chicken (donor2, refrigerated)", raw: qB.raw },
      { label: "PENDING — biryani (donor3)", raw: qC.raw },
      { label: "PENDING — mithai (donor4)", raw: qD.raw },
      { label: "PENDING — dal makhani (donor5)", raw: qE.raw },
      { label: "CLAIMED — sarson saag (donor1 → vol1 → ngo1)", raw: qF.raw },
      { label: "CLAIMED — rice trays (donor2 → vol2 → ngo2)", raw: qG.raw },
      { label: "IN_TRANSIT — dal tadka OTP:7391 (donor3 → vol3 → ngo1)", raw: qH.raw },
      { label: "IN_TRANSIT — palak paneer OTP:2048 (donor5 → vol4 → ngo2)", raw: qI.raw },
    ],

    active_otps: [
      { delivery_donation: dTransH._id, otp: "7391", driver: "Gurpreet Singh", ngo: "Hope Shelter" },
      { delivery_donation: dTransI._id, otp: "2048", driver: "Manpreet Dhillon", ngo: "Annadaan Centre" },
    ],

    articles: articles.map((a) => ({
      id: a._id,
      slug: a.slug,
      title: a.title,
      published: a.published,
    })),

    deliveries: deliveries.map((d) => ({
      id: d._id,
      donation_id: d.donation_id,
      driver_id: d.driver_id,
      ngo_id: d.ngo_id,
      status: d.status,
      dropoff_otp: d.dropoff_otp ?? null,
      delivered_at: d.delivered_at ?? null,
    })),
  };

  const outPath = path.join(__dirname, "..", "..", "bulk-seed-output.json");
  fs.writeFileSync(outPath, JSON.stringify(snapshot, null, 2), "utf8");

  // ── 8. Print summary ───────────────────────────────────────
  console.log("\n╔══════════════════════════════════════════════════════╗");
  console.log("║      ResQaahar — Bulk Seed Complete!                 ║");
  console.log("╚══════════════════════════════════════════════════════╝\n");
  console.log("Password for ALL bulk accounts: %s\n", BULK_PASSWORD);

  console.log("── NGOs ──────────────────────────────────────────────");
  console.log("  ngo-hope@bulk       → Hope Shelter       [APPROVED, accepting]");
  console.log("  ngo-annadaan@bulk   → Annadaan Centre    [APPROVED, 80% full]");
  console.log("  ngo-rotiboti@bulk   → Roti Boti Found.   [APPROVED, FULL — circuit OFF]");
  console.log("  ngo-pending@bulk    → New Light NGO      [PENDING KYC — needs approval]");

  console.log("\n── Donors ────────────────────────────────────────────");
  console.log("  donor-sunrise@bulk  → Sunrise Bakery     [190 pts — Silver]");
  console.log("  donor-golden@bulk   → Golden Dhaba       [60 pts  — Bronze]");
  console.log("  donor-heritage@bulk → Heritage Hotel     [530 pts — Gold]");
  console.log("  donor-starsweet@bulk→ Star Sweet House   [10 pts  — Bronze new]");
  console.log("  donor-tadka@bulk    → Punjabi Tadka      [320 pts — Silver]");

  console.log("\n── Volunteers ────────────────────────────────────────");
  console.log("  vol-ravi@bulk       → Ravi Kumar         [620 pts — Gold]");
  console.log("  vol-simran@bulk     → Simran Kaur        [145 pts — Silver]");
  console.log("  vol-gurpreet@bulk   → Gurpreet Singh     [40 pts  — Bronze]");
  console.log("  vol-manpreet@bulk   → Manpreet Dhillon   [80 pts  — Bronze]");

  console.log("\n── Active OTPs ───────────────────────────────────────");
  console.log("  Donation %s → OTP: 7391  (Gurpreet → Hope Shelter)", dTransH._id);
  console.log("  Donation %s → OTP: 2048  (Manpreet → Annadaan)", dTransI._id);

  console.log("\n── Summary ───────────────────────────────────────────");
  console.log("  NGOs: 4  |  Donors: 5  |  Volunteers: 4");
  console.log("  Donations: %d  |  Deliveries: %d  |  Articles: %d",
    donations.length, deliveries.length, articles.length);
  console.log("\n  Full JSON snapshot: %s\n", outPath);
}

run()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => mongoose.disconnect().catch(() => {}));
