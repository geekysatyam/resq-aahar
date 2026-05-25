const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const authRoutes = require("./routes/auth");
const usersRoutes = require("./routes/users");
const kycRoutes = require("./routes/kyc");
const adminRoutes = require("./routes/admin");
const donationsRoutes = require("./routes/donations");
const deliveriesRoutes = require("./routes/deliveries");
const donorsRoutes = require("./routes/donors");
const publicSiteRoutes = require("./routes/publicSite");
const leaderboardRoutes = require("./routes/leaderboard");
const notificationsRoutes = require("./routes/notifications");
const communityRoutes = require("./routes/community");
const certificateRoutes = require("./routes/certificate");
const publicProfileRoutes = require("./routes/publicProfile");
const superAdminRoutes = require("./routes/superAdmin");
const internalRoutes = require("./routes/internal");

function buildCorsOrigin() {
  const raw = process.env.CLIENT_ORIGIN || "";
  if (!raw || raw === "*") return true;
  const origins = raw.split(",").map((s) => s.trim()).filter(Boolean);
  if (origins.length === 1) return origins[0];
  return (origin, cb) => {
    if (!origin || origins.includes(origin)) return cb(null, true);
    cb(new Error(`CORS: ${origin} not allowed`));
  };
}

function createApp() {
  const app = express();

  app.set("trust proxy", 1);

  app.use(helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }));

  app.use(cors({ origin: buildCorsOrigin(), credentials: true }));

  app.use(
    "/api/auth",
    rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false })
  );
  app.use(
    "/api",
    rateLimit({ windowMs: 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false })
  );

  app.use(express.json({ limit: "2mb" }));

  app.get("/health", (_req, res) => {
    res.json({ ok: true, service: "resqaahar-gateway" });
  });

  app.get("/health/db", async (_req, res) => {
    if (!process.env.MONGODB_URI) {
      return res.status(503).json({ ok: false, error: "MONGODB_URI not configured" });
    }
    try {
      const st = mongoose.connection.readyState;
      if (st !== 1) {
        return res.status(503).json({ ok: false, error: "MongoDB not connected" });
      }
      await mongoose.connection.db.admin().command({ ping: 1 });
      return res.json({ ok: true, mongo: true });
    } catch (err) {
      return res.status(503).json({ ok: false, error: err.message });
    }
  });

  app.use("/api", publicSiteRoutes);
  app.use("/api", authRoutes);
  app.use("/api", usersRoutes);
  app.use("/api", kycRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api", donationsRoutes);
  app.use("/api", deliveriesRoutes);
  app.use("/api", donorsRoutes);
  app.use("/api", leaderboardRoutes);
  app.use("/api", notificationsRoutes);
  app.use("/api", communityRoutes);
  app.use("/api", certificateRoutes);
  app.use("/api", publicProfileRoutes);
  app.use("/api", superAdminRoutes);
  app.use("/api/internal", internalRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  return app;
}

module.exports = { createApp };
