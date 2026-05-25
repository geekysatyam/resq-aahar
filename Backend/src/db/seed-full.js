/**
 * Comprehensive seed — covers all roles, donation statuses, delivery states,
 * badges, ratings, notifications, and articles.
 *
 * Run: npm run seed:full
 * Password for all demo users: Demo@123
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
const Notification = require("../models/Notification");
const Rating = require("../models/Rating");
const Notice = require("../models/Notice");
const PlatformConfig = require("../models/PlatformConfig");
const { hashQrToken } = require("../utils/cryptoQr");

const DEMO_PASSWORD = "Demo@123";

// ── Amritsar geo coords (all within ~3km of each other) ───────────────────────
const COORDS = {
  ngo1:        [74.8723, 31.6340],  // Hope Shelter — Hall Bazaar area
  ngo2:        [74.8800, 31.6280],  // Guru Nanak Sewa Ghar — near Golden Temple
  ngo3:        [74.8650, 31.6420],  // New NGO (KYC pending) — Lawrence Road
  donor1:      [74.8575, 31.6412],  // Arjun Bakery — Model Town
  donor2:      [74.8690, 31.6350],  // Golden Sweets — near Town Hall
  donor3:      [74.8510, 31.6480],  // Priya Home — Ranjit Avenue
  vol1:        [74.8640, 31.6370],  // Ravi — mid-city
  vol2:        [74.8700, 31.6300],  // Simran — near ngo2
  vol3:        [74.8580, 31.6430],  // Jaspreet — near donor1
};

function pt([lng, lat]) {
  return { type: "Point", coordinates: [lng, lat] };
}

const DEMO_EMAILS = [
  "superadmin@resqaahar.local",
  "hope.shelter@demo.local",
  "guru.nanak.sewa@demo.local",
  "new.ngo@demo.local",
  "arjun.bakery@demo.local",
  "golden.sweets@demo.local",
  "priya.home@demo.local",
  "ravi.rider@demo.local",
  "simran.driver@demo.local",
  "jaspreet.van@demo.local",
];

const PLACEHOLDER_JPEG_B64 =
  "/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAG8AP/Z";

function ensurePlaceholderImage() {
  const uploadsDir = path.join(__dirname, "..", "..", "uploads");
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
  const abs = path.join(uploadsDir, "seed-food.jpg");
  if (!fs.existsSync(abs)) fs.writeFileSync(abs, Buffer.from(PLACEHOLDER_JPEG_B64, "base64"));
  return "/uploads/seed-food.jpg";
}

function ai(label, kg, refrig = false) {
  return { items: [{ name: label, quantity_estimate: String(kg) }], requires_refrigeration: refrig, weight_kg: kg };
}

async function clearSeedData() {
  const users = await User.find({ email: { $in: DEMO_EMAILS } }).select("_id").lean();
  const ids = users.map((u) => u._id);
  if (!ids.length) return;
  const donIds = (await Donation.find({ donor_id: { $in: ids } }).select("_id").lean()).map((d) => d._id);
  await Delivery.deleteMany({
    $or: [
      ...(donIds.length ? [{ donation_id: { $in: donIds } }] : []),
      { driver_id: { $in: ids } },
      { ngo_id: { $in: ids } },
    ],
  });
  await Rating.deleteMany({ $or: [{ volunteer_id: { $in: ids } }, { ngo_id: { $in: ids } }] });
  await Notification.deleteMany({ user_id: { $in: ids } });
  if (donIds.length) await Donation.deleteMany({ _id: { $in: donIds } });
  await Article.deleteMany({ slug: { $regex: /^seed-/ } });
  await User.deleteMany({ _id: { $in: ids } });
}

async function run() {
  if (!process.env.MONGODB_URI) { console.error("MONGODB_URI missing"); process.exit(1); }
  const imageUrl = ensurePlaceholderImage();
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  await connectMongo();
  await clearSeedData();

  const now = Date.now();

  // ── SUPER_ADMIN ─────────────────────────────────────────────────────────────
  const superAdmin = await User.create({
    role: "SUPER_ADMIN", name: "Super Admin", email: "superadmin@resqaahar.local",
    password_hash: hash, kyc_status: "APPROVED", points: 0,
  });

  // ── NGOs ─────────────────────────────────────────────────────────────────────
  const ngo1 = await User.create({
    role: "NGO", name: "Hope Shelter", email: "hope.shelter@demo.local",
    password_hash: hash, phone: "+919876543210",
    location: pt(COORDS.ngo1), kyc_status: "APPROVED",
    capacity_status: true, max_capacity_kg: 300, current_inventory_kg: 85,
    max_daily_intake_kg: 120, food_type_preferences: ["VEG", "BAKED", "COOKED"],
    operating_hours: { open: "08:00", close: "20:00" },
    trust_score: 4.8, beneficiary_count: 250, capacity_uptime_days: 42, points: 0,
    badges: [{ id: "SEVA_SATHI", name: "Seva Sathi NGO", earned_at: new Date(now - 30 * 86400000) }],
  });

  const ngo2 = await User.create({
    role: "NGO", name: "Guru Nanak Sewa Ghar", email: "guru.nanak.sewa@demo.local",
    password_hash: hash, phone: "+919876500001",
    location: pt(COORDS.ngo2), kyc_status: "APPROVED",
    capacity_status: true, max_capacity_kg: 500, current_inventory_kg: 440,
    max_daily_intake_kg: 200, food_type_preferences: ["VEG", "COOKED", "PACKAGED"],
    operating_hours: { open: "06:00", close: "22:00" },
    trust_score: 4.6, beneficiary_count: 500, capacity_uptime_days: 90, shortage_mode: true, points: 0,
  });

  // NGO with PENDING KYC
  const ngo3 = await User.create({
    role: "NGO", name: "New Hope Society", email: "new.ngo@demo.local",
    password_hash: hash, phone: "+919876500002",
    location: pt(COORDS.ngo3), kyc_status: "PENDING",
    capacity_status: false, max_capacity_kg: 200, current_inventory_kg: 0,
    food_type_preferences: ["VEG"], points: 0,
  });

  // ── Donors ────────────────────────────────────────────────────────────────────
  const donor1 = await User.create({
    role: "DONOR", name: "Arjun Bakery & Sweets", email: "arjun.bakery@demo.local",
    password_hash: hash, phone: "+919811122233",
    location: pt(COORDS.donor1), kyc_status: "APPROVED",
    donor_type: "BAKERY", verified_badge: true, preferred_pickup_window: "07:00-09:00",
    points: 520, monthly_points: 40, streak_days: 12, average_weekly_kg: 25,
    badges: [
      { id: "FIRST_RESCUE", name: "First Rescue", earned_at: new Date(now - 90 * 86400000) },
      { id: "CENTURY_CLUB", name: "Century Club", earned_at: new Date(now - 30 * 86400000) },
      { id: "STREAK_7", name: "7-Day Streak", earned_at: new Date(now - 5 * 86400000) },
    ],
    last_active_date: new Date(),
  });

  const donor2 = await User.create({
    role: "DONOR", name: "Golden Sweets & Hotel", email: "golden.sweets@demo.local",
    password_hash: hash, phone: "+919811100002",
    location: pt(COORDS.donor2), kyc_status: "APPROVED",
    donor_type: "RESTAURANT", preferred_pickup_window: "14:00-16:00",
    points: 180, monthly_points: 20, streak_days: 3, average_weekly_kg: 12,
    badges: [{ id: "FIRST_RESCUE", name: "First Rescue", earned_at: new Date(now - 45 * 86400000) }],
    last_active_date: new Date(now - 86400000),
  });

  const donor3 = await User.create({
    role: "DONOR", name: "Priya Sharma (Home)", email: "priya.home@demo.local",
    password_hash: hash, phone: "+919811100003",
    location: pt(COORDS.donor3), kyc_status: "APPROVED",
    donor_type: "HOUSEHOLD", preferred_pickup_window: "18:00-20:00",
    points: 30, monthly_points: 10, streak_days: 0, average_weekly_kg: 3,
    badges: [],
    last_active_date: new Date(now - 3 * 86400000),
  });

  // ── Volunteers ────────────────────────────────────────────────────────────────
  const vol1 = await User.create({
    role: "VOLUNTEER", name: "Ravi Singh", email: "ravi.rider@demo.local",
    password_hash: hash, phone: "+919855566677",
    location: pt(COORDS.vol1), kyc_status: "APPROVED",
    vehicle_type: "BIKE", availability_status: "ONLINE", service_radius_km: 6,
    points: 540, monthly_points: 60, weekly_deliveries: 3, total_deliveries: 27,
    reputation_score: 4.7, streak_days: 5,
    badges: [
      { id: "FIRST_RESCUE", name: "First Rescue", earned_at: new Date(now - 60 * 86400000) },
      { id: "PERFECT_VOLUNTEER", name: "Perfect Volunteer", earned_at: new Date(now - 10 * 86400000) },
    ],
    last_active_date: new Date(),
  });

  const vol2 = await User.create({
    role: "VOLUNTEER", name: "Simran Kaur", email: "simran.driver@demo.local",
    password_hash: hash, phone: "+919855500002",
    location: pt(COORDS.vol2), kyc_status: "APPROVED",
    vehicle_type: "CAR", availability_status: "BUSY", service_radius_km: 10,
    points: 220, monthly_points: 30, weekly_deliveries: 2, total_deliveries: 11,
    reputation_score: 4.2, streak_days: 2,
    badges: [{ id: "FIRST_RESCUE", name: "First Rescue", earned_at: new Date(now - 20 * 86400000) }],
    last_active_date: new Date(now - 86400000),
  });

  const vol3 = await User.create({
    role: "VOLUNTEER", name: "Jaspreet Dhillon", email: "jaspreet.van@demo.local",
    password_hash: hash, phone: "+919855500003",
    location: pt(COORDS.vol3), kyc_status: "APPROVED",
    vehicle_type: "VAN", availability_status: "OFFLINE", service_radius_km: 15,
    points: 60, monthly_points: 5, weekly_deliveries: 0, total_deliveries: 3,
    reputation_score: 3.8, streak_days: 0,
    badges: [],
    last_active_date: new Date(now - 5 * 86400000),
  });

  // ── Donations (all statuses) ──────────────────────────────────────────────────
  const expiry6h = new Date(now + 6 * 3600000);
  const expiry2h = new Date(now + 2 * 3600000);
  const expiry30m = new Date(now + 30 * 60000);
  const expiredYesterday = new Date(now - 86400000);

  const qr = {
    p1: "seed-qr-pending-1", p2: "seed-qr-pending-2", p3: "seed-qr-pending-3",
    c1: "seed-qr-claimed-1",
    t1: "seed-qr-transit-1", t2: "seed-qr-transit-2",
    d1: "seed-qr-delivered-1", d2: "seed-qr-delivered-2", d3: "seed-qr-delivered-3",
    s1: "seed-qr-spoiled-1",
    x1: "seed-qr-cancelled-1",
  };

  const [
    donPending1, donPending2, donPending3,
    donClaimed1,
    donTransit1, donTransit2,
    donDelivered1, donDelivered2, donDelivered3,
    donSpoiled1,
    donCancelled1,
  ] = await Donation.create([
    // PENDING — donor1 (bakery), healthy expiry
    {
      donor_id: donor1._id, image_url: imageUrl,
      ai_payload: ai("Mixed bread trays", 12), requires_refrigeration: false,
      pickup_qr_hash: hashQrToken(qr.p1), status: "PENDING",
      expiry_time: expiry6h, pickup_location: pt(COORDS.donor1),
    },
    // PENDING — donor2 (restaurant), amber expiry
    {
      donor_id: donor2._id, image_url: imageUrl,
      ai_payload: ai("Vegetable biryani", 8), requires_refrigeration: false,
      pickup_qr_hash: hashQrToken(qr.p2), status: "PENDING",
      expiry_time: expiry2h, pickup_location: pt(COORDS.donor2),
    },
    // PENDING — donor3 (home), red expiry (near spoil)
    {
      donor_id: donor3._id, image_url: imageUrl,
      ai_payload: ai("Leftover dal makhani", 3), requires_refrigeration: true,
      pickup_qr_hash: hashQrToken(qr.p3), status: "PENDING",
      expiry_time: expiry30m, pickup_location: pt(COORDS.donor3),
    },
    // CLAIMED — donor1 (claimed by vol1 → ngo1)
    {
      donor_id: donor1._id, image_url: imageUrl,
      ai_payload: ai("Catering surplus boxes", 20), requires_refrigeration: false,
      pickup_qr_hash: hashQrToken(qr.c1), status: "CLAIMED",
      expiry_time: expiry6h, pickup_location: pt(COORDS.donor1),
    },
    // IN_TRANSIT — donor1 (vol1 en route → ngo1)
    {
      donor_id: donor1._id, image_url: imageUrl,
      ai_payload: ai("Assorted pastries", 15), requires_refrigeration: false,
      pickup_qr_hash: hashQrToken(qr.t1), status: "IN_TRANSIT",
      expiry_time: expiry6h, pickup_location: pt(COORDS.donor1),
    },
    // IN_TRANSIT — donor2 (vol2 en route → ngo2)
    {
      donor_id: donor2._id, image_url: imageUrl,
      ai_payload: ai("Wedding surplus (paneer)", 35), requires_refrigeration: true,
      pickup_qr_hash: hashQrToken(qr.t2), status: "IN_TRANSIT",
      expiry_time: expiry2h, pickup_location: pt(COORDS.donor2),
    },
    // DELIVERED — donor1 (3 days ago)
    {
      donor_id: donor1._id, image_url: imageUrl,
      ai_payload: ai("Samosas and pakoras", 10), requires_refrigeration: false,
      pickup_qr_hash: hashQrToken(qr.d1), status: "DELIVERED",
      expiry_time: expiredYesterday, pickup_location: pt(COORDS.donor1),
      co2_saved: 25,
    },
    // DELIVERED — donor2 (last week)
    {
      donor_id: donor2._id, image_url: imageUrl,
      ai_payload: ai("Event leftover thali", 18), requires_refrigeration: false,
      pickup_qr_hash: hashQrToken(qr.d2), status: "DELIVERED",
      expiry_time: new Date(now - 7 * 86400000), pickup_location: pt(COORDS.donor2),
      co2_saved: 45,
    },
    // DELIVERED — donor1 (older history)
    {
      donor_id: donor1._id, image_url: imageUrl,
      ai_payload: ai("Bread loaves (end of day)", 8), requires_refrigeration: false,
      pickup_qr_hash: hashQrToken(qr.d3), status: "DELIVERED",
      expiry_time: new Date(now - 14 * 86400000), pickup_location: pt(COORDS.donor1),
      co2_saved: 20,
    },
    // SPOILED — donor2 (expired in transit)
    {
      donor_id: donor2._id, image_url: imageUrl,
      ai_payload: ai("Milk-based sweets", 5), requires_refrigeration: true,
      pickup_qr_hash: hashQrToken(qr.s1), status: "SPOILED",
      expiry_time: new Date(now - 2 * 3600000), pickup_location: pt(COORDS.donor2),
    },
    // CANCELLED — donor3
    {
      donor_id: donor3._id, image_url: imageUrl,
      ai_payload: ai("Home-cooked khichdi", 4), requires_refrigeration: false,
      pickup_qr_hash: hashQrToken(qr.x1), status: "CANCELLED",
      expiry_time: new Date(now - 86400000), pickup_location: pt(COORDS.donor3),
    },
  ]);

  const poly = (from, to) => [
    [COORDS[from][1], COORDS[from][0]],
    [(COORDS[from][1] + COORDS[to][1]) / 2, (COORDS[from][0] + COORDS[to][0]) / 2],
    [COORDS[to][1], COORDS[to][0]],
  ];

  // ── Deliveries (all statuses) ────────────────────────────────────────────────
  const [del1, del2, del3, del4, del5, del6] = await Delivery.create([
    // ACCEPTED (vol1 claimed donClaimed1 → ngo1)
    {
      donation_id: donClaimed1._id, driver_id: vol1._id, ngo_id: ngo1._id,
      status: "ACCEPTED", claimed_at: new Date(now - 5 * 60000),
    },
    // EN_ROUTE_NGO (vol1 picked up donTransit1 → ngo1)
    {
      donation_id: donTransit1._id, driver_id: vol1._id, ngo_id: ngo1._id,
      status: "EN_ROUTE_NGO", dropoff_otp: "4242",
      route_polyline: poly("vol1", "ngo1"),
      claimed_at: new Date(now - 40 * 60000),
      picked_up_at: new Date(now - 25 * 60000),
      driver_first_location: pt(COORDS.vol1),
      driver_last_location: pt([74.868, 31.635]),
      driver_last_at: new Date(now - 2 * 60000),
    },
    // EN_ROUTE_NGO (vol2 — donTransit2 → ngo2, near capacity)
    {
      donation_id: donTransit2._id, driver_id: vol2._id, ngo_id: ngo2._id,
      status: "EN_ROUTE_NGO", dropoff_otp: "7777",
      route_polyline: poly("vol2", "ngo2"),
      claimed_at: new Date(now - 60 * 60000),
      picked_up_at: new Date(now - 45 * 60000),
      driver_first_location: pt(COORDS.vol2),
      driver_last_location: pt([74.875, 31.629]),
      driver_last_at: new Date(now - 3 * 60000),
    },
    // COMPLETED — 3 days ago (vol1 → ngo1)
    {
      donation_id: donDelivered1._id, driver_id: vol1._id, ngo_id: ngo1._id,
      status: "COMPLETED", dropoff_otp: "8899",
      route_polyline: poly("vol1", "ngo1"),
      claimed_at: new Date(now - 3 * 86400000),
      picked_up_at: new Date(now - 3 * 86400000 + 600000),
      delivered_at: new Date(now - 3 * 86400000 + 1200000),
    },
    // COMPLETED — last week (vol2 → ngo2)
    {
      donation_id: donDelivered2._id, driver_id: vol2._id, ngo_id: ngo2._id,
      status: "COMPLETED", dropoff_otp: "1234",
      route_polyline: poly("vol2", "ngo2"),
      claimed_at: new Date(now - 7 * 86400000),
      picked_up_at: new Date(now - 7 * 86400000 + 600000),
      delivered_at: new Date(now - 7 * 86400000 + 1200000),
    },
    // REVOKED_IDLE (vol3 never moved toward pickup)
    {
      donation_id: donDelivered3._id, driver_id: vol3._id, ngo_id: ngo1._id,
      status: "REVOKED_IDLE",
      claimed_at: new Date(now - 30 * 60000),
      driver_first_location: pt(COORDS.vol3),
      driver_last_location: pt(COORDS.vol3),
      driver_last_at: new Date(now - 25 * 60000),
    },
  ]);

  // ── Ratings ─────────────────────────────────────────────────────────────────
  await Rating.create([
    {
      delivery_id: del4._id, volunteer_id: vol1._id, ngo_id: ngo1._id,
      punctuality: 5, condition: 5, behaviour: 5, average: 5.0, note: "Excellent service!",
    },
    {
      delivery_id: del5._id, volunteer_id: vol2._id, ngo_id: ngo2._id,
      punctuality: 4, condition: 4, behaviour: 5, average: 4.33, note: "Good job.",
    },
  ]);

  // ── Notifications ─────────────────────────────────────────────────────────────
  await Notification.create([
    { user_id: donor1._id, type: "DONATION_CLAIMED", message: "Ravi Singh claimed your donation of Mixed bread trays.", read: false },
    { user_id: donor1._id, type: "DONATION_EN_ROUTE", message: "Your donation is en route to Hope Shelter.", read: true },
    { user_id: vol1._id, type: "RATING_RECEIVED", message: "You received a 5/5 rating from Hope Shelter. Keep it up!", read: false },
    { user_id: ngo1._id, type: "DRIVER_NEARBY", message: "Ravi Singh is on the way with 15kg of food.", read: false },
    { user_id: ngo2._id, type: "SHORTAGE_ALERT", message: "You are in shortage mode. Donors and volunteers have been notified.", read: true },
    { user_id: vol2._id, type: "IDLE_WARNING", message: "You have 5 minutes to reach the pickup before your delivery is revoked.", read: false },
  ]);

  // ── Articles ─────────────────────────────────────────────────────────────────
  await Article.create([
    {
      title: "How ResQaahar is Changing Amritsar's Food Landscape",
      slug: "seed-how-resqaahar-changing-amritsar",
      excerpt: "From bakeries to homes, surplus food now reaches thousands of beneficiaries every week.",
      body: "ResQaahar has connected over 50 donors with 3 verified NGOs since launch. In just three months, volunteers have completed 200+ deliveries, rescuing over 2,000 kg of food that would have otherwise gone to waste.",
      category: "Impact", published: true, published_at: new Date(now - 2 * 86400000),
    },
    {
      title: "Meet Ravi — Amritsar's Top-Ranked Volunteer",
      slug: "seed-meet-ravi-top-volunteer",
      excerpt: "A 25-year-old on a bike who has single-handedly delivered 27 donations.",
      body: "Ravi Singh cycles 50km a week to pick up surplus food from bakeries and deliver it to shelters. His reputation score of 4.7/5 makes him the highest-ranked volunteer on the platform.",
      category: "Community", published: true, published_at: new Date(now - 5 * 86400000),
    },
    {
      title: "NGO Spotlight: Hope Shelter's Journey",
      slug: "seed-ngo-spotlight-hope-shelter",
      excerpt: "Hope Shelter has received 85kg this week alone — here's how they use it.",
      body: "Hope Shelter serves 250 beneficiaries daily. With ResQaahar, they have eliminated their daily morning food shortage. 'We used to turn people away,' says the shelter director. 'Now we have surplus.'",
      category: "Spotlight", published: true, published_at: new Date(now - 10 * 86400000),
    },
    {
      title: "Understanding CO2 Savings in Food Rescue",
      slug: "seed-understanding-co2-savings",
      excerpt: "Every kilogram of rescued food prevents 2.5kg of CO2 from being emitted.",
      body: "When food is wasted, it doesn't just represent a loss of nutrition — it represents all the carbon emitted in its production, transport, and disposal. ResQaahar's CO2 metric helps donors and volunteers see the environmental impact of their actions.",
      category: "Education", published: true, published_at: new Date(now - 15 * 86400000),
    },
    {
      title: "Coming Soon: Recurring Donations for Verified Donors",
      slug: "seed-coming-soon-recurring-donations",
      excerpt: "Verified donors will soon be able to schedule weekly surplus pickups automatically.",
      body: "We are building a scheduling system that lets verified donors set a recurring weekly surplus window. The system will auto-create a PENDING donation draft at the scheduled time and notify nearby volunteers 30 minutes before the pickup window opens.",
      category: "News", published: false,
    },
  ]);

  // ── Platform config (singleton) ─────────────────────────────────────────────
  await PlatformConfig.findByIdAndUpdate(
    "singleton",
    {
      $setOnInsert: {
        welcome_banner: "Rescuing Food. Nourishing Lives — Amritsar.",
        max_volunteer_radius_km: 25,
        min_donation_kg: 0.5,
        points_per_delivery: 20,
        points_per_kg: 5,
        grace_period_minutes: 5,
        maintenance_mode: false,
        maintenance_message: "",
        contact_email: "hello@resqaahar.org",
      },
    },
    { upsert: true }
  );

  // ── Community notices ────────────────────────────────────────────────────────
  const adminUser = await User.findOne({ role: "ADMIN" }).lean();
  const ngoUser = await User.findOne({ role: "NGO", kyc_status: "APPROVED" }).lean();
  await Notice.deleteMany({});
  await Notice.insertMany([
    {
      title: "Welcome to the ResQaahar Community Board!",
      body: "This is the place for updates, events, and urgent alerts from NGOs and admins in your area. Check back regularly.",
      type: "GENERAL",
      author_id: adminUser?._id ?? "seed",
      author_name: adminUser?.name ?? "Admin",
      author_role: "ADMIN",
      pinned: true,
    },
    {
      title: "Urgent: Hope Shelter needs cooked meals this weekend",
      body: "Hope Shelter is running critically low on cooked food. If you have surplus from an event or restaurant, please list it NOW. Volunteers are on standby.",
      type: "URGENT",
      author_id: ngoUser?._id ?? "seed",
      author_name: ngoUser?.name ?? "Hope Shelter",
      author_role: "NGO",
      pinned: false,
    },
    {
      title: "Food Rescue Drive — 26 Jan at Golden Temple area",
      body: "We are organising a community food rescue drive on Republic Day. Volunteer pickups from 8am–12pm. Join us to rescue 500kg in a single day!",
      type: "EVENT",
      author_id: adminUser?._id ?? "seed",
      author_name: adminUser?.name ?? "Admin",
      author_role: "ADMIN",
      pinned: false,
    },
    {
      title: "Platform update: Carbon Credit Certificates now available",
      body: "Donors who have completed at least one delivery can now download a personalised Carbon Credit PDF certificate from their Journey dashboard.",
      type: "GENERAL",
      author_id: adminUser?._id ?? "seed",
      author_name: adminUser?.name ?? "Admin",
      author_role: "ADMIN",
      pinned: false,
    },
  ]);

  // ── Print summary ────────────────────────────────────────────────────────────
  console.log("\n══════════════════════════════════════════════");
  console.log("  ResQaahar Full Seed Complete — Demo@123");
  console.log("══════════════════════════════════════════════");
  console.log("\nROLES & CREDENTIALS:");
  console.log("  SUPER_ADMIN  superadmin@resqaahar.local");
  console.log("  NGO (approved, healthy)  hope.shelter@demo.local");
  console.log("  NGO (approved, near cap + shortage)  guru.nanak.sewa@demo.local");
  console.log("  NGO (pending KYC)  new.ngo@demo.local");
  console.log("  DONOR (bakery, gold rank, verified)  arjun.bakery@demo.local");
  console.log("  DONOR (restaurant, silver rank)  golden.sweets@demo.local");
  console.log("  DONOR (household, bronze)  priya.home@demo.local");
  console.log("  VOLUNTEER (bike, gold, online)  ravi.rider@demo.local");
  console.log("  VOLUNTEER (car, silver, busy)  simran.driver@demo.local");
  console.log("  VOLUNTEER (van, bronze, offline)  jaspreet.van@demo.local");
  console.log("\nDONATION STATUSES SEEDED:");
  console.log("  PENDING ×3 (green/amber/red expiry)");
  console.log("  CLAIMED ×1  | IN_TRANSIT ×2 | DELIVERED ×3");
  console.log("  SPOILED ×1  | CANCELLED ×1");
  console.log("\nDELIVERY STATUSES SEEDED:");
  console.log("  ACCEPTED ×1 | EN_ROUTE_NGO ×2 | COMPLETED ×2 | REVOKED_IDLE ×1");
  console.log("\nQR TOKENS (use for confirm-pickup):");
  console.log("  CLAIMED   →  " + qr.c1);
  console.log("  IN_TRANSIT→  " + qr.t1 + "  OTP: 4242");
  console.log("  IN_TRANSIT→  " + qr.t2 + "  OTP: 7777");
  console.log("══════════════════════════════════════════════\n");
}

run()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => mongoose.disconnect().catch(() => {}));
