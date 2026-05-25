const mongoose = require("mongoose");

const platformConfigSchema = new mongoose.Schema(
  {
    _id: { type: String, default: "singleton" },
    welcome_banner: { type: String, default: "Rescuing Food. Nourishing Lives." },
    max_volunteer_radius_km: { type: Number, default: 25 },
    min_donation_kg: { type: Number, default: 0.5 },
    points_per_delivery: { type: Number, default: 20 },
    points_per_kg: { type: Number, default: 5 },
    grace_period_minutes: { type: Number, default: 5 },
    maintenance_mode: { type: Boolean, default: false },
    maintenance_message: { type: String, default: "" },
    contact_email: { type: String, default: "hello@resqaahar.org" },
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" } }
);

module.exports = mongoose.model("PlatformConfig", platformConfigSchema);
