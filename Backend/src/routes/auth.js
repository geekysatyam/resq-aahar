const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");
const { authRequired } = require("../middleware/auth");
const { sendWelcome } = require("../services/email");

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const router = express.Router();

function signToken(row) {
  return jwt.sign(
    {
      sub: row.id || row._id,
      role: row.role,
      kyc_status: row.kyc_status,
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

router.post("/register", async (req, res) => {
  const { email, password, name, role } = req.body || {};
  if (!email || !password || !name || !role)
    return res.status(400).json({ error: "email, password, name, role required" });
  const r = String(role).toUpperCase();
  if (!["DONOR", "VOLUNTEER", "NGO"].includes(r))
    return res.status(400).json({ error: "Invalid role" });
  const hash = await bcrypt.hash(String(password), 10);
  const kyc = r === "NGO" ? "PENDING" : "APPROVED";
  try {
    const row = await User.create({
      role: r,
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      password_hash: hash,
      kyc_status: kyc,
    });
    const out = {
      id: row._id,
      role: row.role,
      name: row.name,
      email: row.email,
      kyc_status: row.kyc_status,
      points: row.points,
    };
    const token = signToken({ ...out, id: row._id });
    sendWelcome(out.email, out.name, out.role).catch(() => {});
    return res.status(201).json({ token, user: out });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: "Email already registered" });
    console.error(e);
    return res.status(500).json({ error: "Registration failed" });
  }
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password)
    return res.status(400).json({ error: "email and password required" });
  const row = await User.findOne({
    email: String(email).toLowerCase().trim(),
  }).lean();
  if (!row) return res.status(401).json({ error: "Invalid credentials" });
  const ok = await bcrypt.compare(String(password), row.password_hash);
  if (!ok) return res.status(401).json({ error: "Invalid credentials" });
  const token = signToken({ ...row, id: row._id });
  const { password_hash: _p, _id, ...rest } = row;
  return res.json({ token, user: { ...rest, id: _id } });
});

router.get("/me", authRequired, async (req, res) => {
  const row = await User.findById(req.user.id).lean();
  if (!row) return res.status(404).json({ error: "User not found" });
  const loc = row.location;
  let lng = null;
  let lat = null;
  if (loc && Array.isArray(loc.coordinates)) {
    lng = loc.coordinates[0];
    lat = loc.coordinates[1];
  }
  return res.json({
    id: row._id,
    role: row.role,
    name: row.name,
    email: row.email,
    kyc_status: row.kyc_status,
    kyc_doc_url: row.kyc_doc_url,
    kyc_rejection_reason: row.kyc_rejection_reason ?? null,
    points: row.points,
    monthly_points: row.monthly_points,
    // NGO
    capacity_status: row.capacity_status,
    max_capacity_kg: row.max_capacity_kg,
    current_inventory_kg: row.current_inventory_kg,
    shortage_mode: row.shortage_mode,
    food_type_preferences: row.food_type_preferences ?? [],
    operating_hours: row.operating_hours,
    trust_score: row.trust_score,
    beneficiary_count: row.beneficiary_count,
    // Volunteer
    availability_status: row.availability_status,
    reputation_score: row.reputation_score,
    vehicle_type: row.vehicle_type,
    // Gamification
    streak_days: row.streak_days,
    badges: row.badges ?? [],
    phone: row.phone,
    lng,
    lat,
  });
});

// Google OAuth — verify ID token from frontend, upsert user
router.post("/auth/google", async (req, res) => {
  const { credential, role } = req.body || {};
  if (!credential) return res.status(400).json({ error: "credential required" });
  if (!process.env.GOOGLE_CLIENT_ID)
    return res.status(503).json({ error: "Google auth not configured on server" });

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch {
    return res.status(401).json({ error: "Invalid Google credential" });
  }

  const { email, name, sub: googleId } = payload;
  if (!email) return res.status(400).json({ error: "Google account has no email" });

  let user = await User.findOne({ email: email.toLowerCase() });
  const isNew = !user;

  if (isNew) {
    const r = String(role || "DONOR").toUpperCase();
    if (!["DONOR", "VOLUNTEER", "NGO"].includes(r))
      return res.status(400).json({ error: "Invalid role" });
    user = await User.create({
      role: r,
      name: name || email.split("@")[0],
      email: email.toLowerCase(),
      password_hash: await bcrypt.hash(googleId, 10), // unusable password
      kyc_status: r === "NGO" ? "PENDING" : "APPROVED",
      google_id: googleId,
    });
    sendWelcome(user.email, user.name, user.role).catch(() => {});
  } else if (!user.google_id) {
    // existing email/password account — link Google
    user.google_id = googleId;
    await user.save();
  }

  const token = signToken({ ...user.toObject(), id: user._id });
  const { password_hash: _p, ...rest } = user.toObject();
  return res.status(isNew ? 201 : 200).json({ token, user: { ...rest, id: user._id } });
});

module.exports = router;
