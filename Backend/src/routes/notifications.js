const express = require("express");
const Notification = require("../models/Notification");
const { authRequired } = require("../middleware/auth");

const router = express.Router();

router.get("/notifications", authRequired, async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 30, 50);
  const notes = await Notification.find({ user_id: req.user.id })
    .sort({ created_at: -1 })
    .limit(limit)
    .lean();
  const unread = await Notification.countDocuments({ user_id: req.user.id, read: false });
  res.json({ notifications: notes, unread });
});

router.patch("/notifications/read-all", authRequired, async (req, res) => {
  await Notification.updateMany({ user_id: req.user.id, read: false }, { $set: { read: true } });
  res.json({ ok: true });
});

router.patch("/notifications/:id/read", authRequired, async (req, res) => {
  await Notification.updateOne({ _id: req.params.id, user_id: req.user.id }, { $set: { read: true } });
  res.json({ ok: true });
});

module.exports = router;
