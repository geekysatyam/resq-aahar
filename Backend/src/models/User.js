const mongoose = require("mongoose");
const { randomUUID } = require("crypto");

const pointSchema = new mongoose.Schema(
  { type: { type: String, enum: ["Point"], required: true }, coordinates: { type: [Number], required: true } },
  { _id: false }
);

const badgeSchema = new mongoose.Schema(
  { id: String, name: String, earned_at: Date },
  { _id: false }
);

const operatingHoursSchema = new mongoose.Schema(
  { open: { type: String, default: "09:00" }, close: { type: String, default: "21:00" } },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => randomUUID() },
    role: {
      type: String,
      enum: ["DONOR", "VOLUNTEER", "NGO", "ADMIN", "SUPER_ADMIN"],
      required: true,
    },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password_hash: { type: String, required: true },
    phone: String,
    location: pointSchema,
    kyc_status: { type: String, enum: ["PENDING", "APPROVED", "REJECTED"], default: "PENDING" },
    kyc_doc_url: String,
    kyc_rejection_reason: String,
    is_active: { type: Boolean, default: true },

    // ── NGO fields ──────────────────────────────────────────────────────────
    capacity_status: { type: Boolean, default: true },
    max_capacity_kg: { type: Number, default: 500 },
    current_inventory_kg: { type: Number, default: 0 },
    max_daily_intake_kg: { type: Number, default: 200 },
    food_type_preferences: {
      type: [{ type: String, enum: ["VEG", "NON_VEG", "BAKED", "PACKAGED", "COOKED"] }],
      default: ["VEG", "BAKED", "COOKED"],
    },
    operating_hours: { type: operatingHoursSchema, default: () => ({ open: "09:00", close: "21:00" }) },
    trust_score: { type: Number, default: 0, min: 0, max: 5 },
    public_profile_url: String,
    beneficiary_count: { type: Number, default: 0 },
    shortage_mode: { type: Boolean, default: false },
    capacity_uptime_days: { type: Number, default: 0 },

    // ── Donor fields ─────────────────────────────────────────────────────────
    donor_type: {
      type: String,
      enum: ["RESTAURANT", "HOUSEHOLD", "CORPORATE", "BAKERY", "EVENT"],
      default: "RESTAURANT",
    },
    preferred_pickup_window: { type: String, default: "" },
    average_weekly_kg: { type: Number, default: 0 },
    verified_badge: { type: Boolean, default: false },

    // ── Volunteer fields ──────────────────────────────────────────────────────
    vehicle_type: {
      type: String,
      enum: ["BIKE", "CAR", "VAN", "CYCLE"],
      default: "BIKE",
    },
    availability_status: {
      type: String,
      enum: ["ONLINE", "OFFLINE", "BUSY"],
      default: "OFFLINE",
    },
    service_radius_km: { type: Number, default: 5 },
    total_deliveries: { type: Number, default: 0 },
    reputation_score: { type: Number, default: 5.0, min: 0, max: 5 },
    aadhaar_verified: { type: Boolean, default: false },

    // ── Gamification (all roles) ──────────────────────────────────────────────
    points: { type: Number, default: 0 },
    monthly_points: { type: Number, default: 0 },
    weekly_deliveries: { type: Number, default: 0 },
    streak_days: { type: Number, default: 0 },
    last_active_date: Date,
    badges: { type: [badgeSchema], default: [] },
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" } }
);

userSchema.index({ location: "2dsphere" }, { sparse: true });
userSchema.index({ role: 1 });
userSchema.index({ points: -1 });
userSchema.index({ monthly_points: -1 });

module.exports = mongoose.model("User", userSchema);
