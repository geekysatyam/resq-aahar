const express = require("express");
const User = require("../models/User");
const Donation = require("../models/Donation");
const Article = require("../models/Article");
const Rating = require("../models/Rating");
const { authRequired } = require("../middleware/auth");
const { requireRole } = require("../middleware/requireRole");
const { withId, withIdMany } = require("../utils/mongoDoc");
const { sendKycApproved, sendKycRejected } = require("../services/email");

const router = express.Router();

function slugify(raw) {
  const s = String(raw || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return s.length ? s : "article";
}

async function uniqueSlug(base, excludeId = null) {
  let candidate = base;
  let n = 0;
  for (;;) {
    const q = { slug: candidate };
    if (excludeId) q._id = { $ne: excludeId };
    const exists = await Article.findOne(q).select("_id").lean();
    if (!exists) return candidate;
    n += 1;
    candidate = `${base}-${n}`;
  }
}

router.use(authRequired, requireRole("ADMIN"));

router.get("/kyc/pending", async (_req, res) => {
  const rows = await User.find({ role: "NGO", kyc_status: "PENDING" })
    .select("name email kyc_status kyc_doc_url created_at")
    .sort({ kyc_doc_url: -1, created_at: 1 })
    .lean();
  const out = rows.map((r) => ({
    id: r._id,
    name: r.name,
    email: r.email,
    kyc_status: r.kyc_status,
    kyc_doc_url: r.kyc_doc_url,
    created_at: r.created_at,
  }));
  res.json(out);
});

router.post("/kyc/:userId", async (req, res) => {
  const { action, rejection_reason } = req.body || {};
  const uid = req.params.userId;
  if (!["approve", "reject"].includes(action))
    return res.status(400).json({ error: "action must be approve or reject" });
  const status = action === "approve" ? "APPROVED" : "REJECTED";
  const update = { kyc_status: status, updated_at: new Date() };
  if (action === "reject" && rejection_reason) update.kyc_rejection_reason = String(rejection_reason).trim();
  const r = await User.findOneAndUpdate({ _id: uid, role: "NGO" }, { $set: update });
  if (!r) return res.status(404).json({ error: "NGO not found" });
  if (action === "approve") sendKycApproved(r.email, r.name).catch(() => {});
  else sendKycRejected(r.email, r.name, rejection_reason || "").catch(() => {});
  res.json({ ok: true, kyc_status: status });
});

router.get("/stats", async (_req, res) => {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const firstOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

  const [
    total_donors, total_volunteers, total_ngos, completed_donations,
    active_donors_30d, active_volunteers_30d, kgThisMonth,
  ] = await Promise.all([
    User.countDocuments({ role: "DONOR" }),
    User.countDocuments({ role: "VOLUNTEER" }),
    User.countDocuments({ role: "NGO" }),
    Donation.countDocuments({ status: "DELIVERED" }),
    User.countDocuments({ role: "DONOR", last_active_date: { $gte: thirtyDaysAgo } }),
    User.countDocuments({ role: "VOLUNTEER", last_active_date: { $gte: thirtyDaysAgo } }),
    Donation.aggregate([
      { $match: { status: "DELIVERED", created_at: { $gte: firstOfMonth } } },
      { $group: { _id: null, total: { $sum: "$ai_payload.weight_kg" } } },
    ]),
  ]);

  res.json({
    total_donors,
    total_volunteers,
    total_ngos,
    completed_donations,
    active_donors_30d,
    active_volunteers_30d,
    total_kg_this_month: Math.round((kgThisMonth[0]?.total ?? 0) * 10) / 10,
  });
});

router.get("/users", async (req, res) => {
  const { q = "", role = "", page = "1", limit = "20" } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));
  const skip = (pageNum - 1) * limitNum;

  const filter = {};
  if (q.trim()) {
    const re = new RegExp(q.trim(), "i");
    filter.$or = [{ name: re }, { email: re }];
  }
  if (role && role !== "ALL") filter.role = role.toUpperCase();

  const [rows, total] = await Promise.all([
    User.find(filter)
      .select("name email role kyc_status is_active points created_at last_active_date")
      .sort({ created_at: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    User.countDocuments(filter),
  ]);

  res.json({
    users: rows.map((u) => ({ ...u, id: u._id })),
    total,
    page: pageNum,
    pages: Math.ceil(total / limitNum),
  });
});

router.patch("/users/:id/status", async (req, res) => {
  const { action } = req.body || {};
  if (!["deactivate", "reactivate"].includes(action))
    return res.status(400).json({ error: "action must be deactivate or reactivate" });
  const is_active = action === "reactivate";
  const r = await User.findByIdAndUpdate(
    req.params.id,
    { $set: { is_active, updated_at: new Date() } },
    { new: true }
  ).select("name is_active");
  if (!r) return res.status(404).json({ error: "User not found" });
  res.json({ ok: true, is_active: r.is_active });
});

router.get("/donations/flagged", async (req, res) => {
  const { page = "1", limit = "20" } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));
  const skip = (pageNum - 1) * limitNum;

  const filter = { status: { $in: ["SPOILED", "CANCELLED"] } };
  const [rows, total] = await Promise.all([
    Donation.find(filter)
      .sort({ created_at: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Donation.countDocuments(filter),
  ]);

  const donorIds = [...new Set(rows.map((r) => r.donor_id))];
  const donors = await User.find({ _id: { $in: donorIds } }).select("name email").lean();
  const donorMap = Object.fromEntries(donors.map((d) => [d._id, d]));

  const out = rows.map((d) => ({
    id: d._id,
    status: d.status,
    donor_name: donorMap[d.donor_id]?.name ?? "Unknown",
    donor_email: donorMap[d.donor_id]?.email ?? "",
    weight_kg: d.ai_payload?.weight_kg ?? null,
    created_at: d.created_at,
  }));

  res.json({ donations: out, total, page: pageNum, pages: Math.ceil(total / limitNum) });
});

router.get("/articles", async (_req, res) => {
  const rows = await Article.find()
    .sort({ created_at: -1 })
    .lean();
  res.json(withIdMany(rows));
});

router.post("/articles", async (req, res) => {
  const { title, excerpt, body, category, published, slug: slugIn } = req.body || {};
  if (!title || String(title).trim() === "")
    return res.status(400).json({ error: "title required" });
  const pub = Boolean(published);
  const cat = category != null && String(category).trim() !== "" ? String(category).trim() : "News";
  const excerptVal = excerpt != null ? String(excerpt) : "";
  const bodyVal = body != null ? String(body) : "";
  try {
    const base = slugify(slugIn || title);
    const slug = await uniqueSlug(base);
    const publishedAt = pub ? new Date() : null;
    const row = await Article.create({
      title: String(title).trim(),
      slug,
      excerpt: excerptVal,
      body: bodyVal,
      category: cat,
      published: pub,
      published_at: publishedAt,
    });
    res.status(201).json(withId(row.toObject()));
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: "Slug already exists" });
    console.error(e);
    res.status(500).json({ error: "Failed to create article" });
  }
});

router.patch("/articles/:id", async (req, res) => {
  const id = req.params.id;
  const { title, excerpt, body, category, published, slug: slugIn } = req.body || {};
  const existing = await Article.findById(id).lean();
  if (!existing) return res.status(404).json({ error: "Article not found" });
  let slug = existing.slug;
  if (slugIn != null && String(slugIn).trim() !== "") {
    const base = slugify(slugIn);
    if (base !== existing.slug) slug = await uniqueSlug(base, id);
  }
  const pub = published !== undefined ? Boolean(published) : existing.published;
  let publishedAt = existing.published_at;
  if (pub && !existing.published) publishedAt = new Date();
  else if (!pub) publishedAt = null;
  else if (pub && !publishedAt) publishedAt = new Date();

  try {
    const row = await Article.findByIdAndUpdate(
      id,
      {
        $set: {
          ...(title != null ? { title: String(title).trim() } : {}),
          slug,
          ...(excerpt !== undefined ? { excerpt: String(excerpt) } : {}),
          ...(body !== undefined ? { body: String(body) } : {}),
          ...(category != null ? { category: String(category).trim() } : {}),
          published: pub,
          published_at: publishedAt,
          updated_at: new Date(),
        },
      },
      { new: true }
    ).lean();
    res.json(withId(row));
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: "Slug already exists" });
    console.error(e);
    res.status(500).json({ error: "Failed to update article" });
  }
});

router.delete("/articles/:id", async (req, res) => {
  const r = await Article.findByIdAndDelete(req.params.id);
  if (!r) return res.status(404).json({ error: "Article not found" });
  res.json({ ok: true });
});

router.patch("/users/:id/verify-badge", async (req, res) => {
  const { grant } = req.body || {};
  const r = await User.findOneAndUpdate(
    { _id: req.params.id, role: "DONOR" },
    { $set: { verified_badge: !!grant, updated_at: new Date() } },
    { new: true }
  ).select("name verified_badge");
  if (!r) return res.status(404).json({ error: "Donor not found" });
  res.json({ ok: true, verified_badge: r.verified_badge, name: r.name });
});

router.get("/users/:id/ratings", async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, role: "VOLUNTEER" }).select("name reputation_score").lean();
  if (!user) return res.status(404).json({ error: "Volunteer not found" });
  const ratings = await Rating.find({ volunteer_id: req.params.id })
    .sort({ created_at: -1 })
    .limit(50)
    .lean();
  res.json({
    volunteer: { id: user._id, name: user.name, reputation_score: user.reputation_score ?? null },
    ratings: withIdMany(ratings),
  });
});

module.exports = router;
