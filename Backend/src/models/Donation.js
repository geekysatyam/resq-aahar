const mongoose = require("mongoose");
const { randomUUID } = require("crypto");

const pointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["Point"], required: true },
    coordinates: { type: [Number], required: true },
  },
  { _id: false }
);

const donationSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => randomUUID() },
    donor_id: { type: String, ref: "User", required: true, index: true },
    image_url: { type: String, required: true },
    ai_payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    requires_refrigeration: { type: Boolean, default: false },
    pickup_qr_hash: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: ["PENDING", "CLAIMED", "IN_TRANSIT", "DELIVERED", "SPOILED", "CANCELLED"],
      default: "PENDING",
      index: true,
    },
    expiry_time: Date,
    pickup_location: pointSchema,
    co2_saved: Number,
  },
  { timestamps: { createdAt: "created_at", updatedAt: false } }
);

donationSchema.index({ pickup_location: "2dsphere" }, { sparse: true });
donationSchema.index({ created_at: -1 });

module.exports = mongoose.model("Donation", donationSchema);
