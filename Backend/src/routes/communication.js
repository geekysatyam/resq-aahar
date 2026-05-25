const express = require("express");
const Notice = require("../models/Notice");
const { authRequired } = require("../middleware/auth");
const { withId, withIdMany } = require("../utils/mongoDoc");

const router = express.Router();

const POST_ROLES = ["ADMIN", "SUPER_ADMIN", "NGO"];

router.get("/community/notices", async (req, res) => {
  const { page = "1", limit = "20" } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, parseInt(limit));
  const skip = (pageNum - 1) * limitNum;

  const [rows, total] = await Promise.all([
    Notice.find()
      .sort({ pinned: -1, created_at: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Notice.countDocuments(),
  ]);

  res.json({ notices: withIdMany(rows), total, page: pageNum, pages: Math.ceil(total / limitNum) });
});

router.post("/community/notices", authRequired, async (req, res) => {
  const role = req.user.role?.toUpperCase();
  if (!POST_ROLES.includes(role))
    return res.status(403).json({ error: "Only ADMIN, SUPER_ADMIN, or NGO can post notices" });

  const { title, body, type = "GENERAL" } = req.body || {};
  if (!title?.trim()) return res.status(400).json({ error: "title required" });
  if (!["GENERAL", "URGENT", "EVENT"].includes(type))
    return res.status(400).json({ error: "Invalid type" });

  const notice = await Notice.create({
    title: String(title).trim(),
    body: body ? String(body).trim() : "",
    type,
    author_id: req.user.id,
    author_name: req.user.name || "Unknown",
    author_role: role,
  });
  res.status(201).json(withId(notice.toObject()));
});

router.delete("/community/notices/:id", authRequired, async (req, res) => {
  const role = req.user.role?.toUpperCase();
  if (!["ADMIN", "SUPER_ADMIN"].includes(role))
    return res.status(403).json({ error: "Admin only" });
  const r = await Notice.findByIdAndDelete(req.params.id);
  if (!r) return res.status(404).json({ error: "Notice not found" });
  res.json({ ok: true });
});

router.patch("/community/notices/:id/pin", authRequired, async (req, res) => {
  const role = req.user.role?.toUpperCase();
  if (!["ADMIN", "SUPER_ADMIN"].includes(role))
    return res.status(403).json({ error: "Admin only" });
  const { pinned } = req.body || {};
  const r = await Notice.findByIdAndUpdate(req.params.id, { $set: { pinned: !!pinned } }, { new: true }).lean();
  if (!r) return res.status(404).json({ error: "Notice not found" });
  res.json(withId(r));
});

module.exports = router;
