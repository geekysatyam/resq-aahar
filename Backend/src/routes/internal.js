const express = require("express");
const { cronAuthRequired } = require("../middleware/cronAuth");
const { spoilExpired, idleRevoke } = require("../jobs/cron");

const router = express.Router();

router.all("/cron/spoil-expired", cronAuthRequired, async (_req, res) => {
  try {
    await spoilExpired();
    res.json({ ok: true, job: "spoil-expired" });
  } catch (e) {
    console.error("[cron] spoil-expired", e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

router.all("/cron/idle-revoke", cronAuthRequired, async (_req, res) => {
  try {
    await idleRevoke();
    res.json({ ok: true, job: "idle-revoke" });
  } catch (e) {
    console.error("[cron] idle-revoke", e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

module.exports = router;
