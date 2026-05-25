const express = require("express");
const multer = require("multer");
const cloudinaryStorage = require("../utils/cloudinaryStorage");
const User = require("../models/User");
const { authRequired } = require("../middleware/auth");

const router = express.Router();

const upload = multer({ storage: cloudinaryStorage("resqaahar/kyc", "auto"), limits: { fileSize: 15 * 1024 * 1024 } });

router.post(
  "/kyc/document",
  authRequired,
  upload.single("document"),
  async (req, res) => {
    if (req.user.role !== "NGO")
      return res.status(403).json({ error: "NGO only" });
    if (!req.file) return res.status(400).json({ error: "document file required" });
    const url = req.file.path;
    await User.updateOne(
      { _id: req.user.id },
      { $set: { kyc_doc_url: url, kyc_status: "PENDING", updated_at: new Date() } }
    );
    res.json({ ok: true, kyc_doc_url: url, kyc_status: "PENDING" });
  }
);

module.exports = router;
