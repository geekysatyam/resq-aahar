const mongoose = require("mongoose");
const { randomUUID } = require("crypto");

const pointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["Point"], required: true },
    coordinates: { type: [Number], required: true },
  },
  { _id: false }
);

const deliverySchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => randomUUID() },
    donation_id: { type: String, ref: "Donation", required: true, index: true },
    driver_id: { type: String, ref: "User", required: true, index: true },
    ngo_id: { type: String, ref: "User", required: true, index: true },
    dropoff_otp: String,
    status: {
      type: String,
      enum: ["ACCEPTED", "AT_BAKERY", "EN_ROUTE_NGO", "COMPLETED", "REVOKED_IDLE"],
      default: "ACCEPTED",
      index: true,
    },
    route_polyline: mongoose.Schema.Types.Mixed,
    claimed_at: { type: Date, default: Date.now },
    picked_up_at: Date,
    delivered_at: Date,
    driver_first_location: pointSchema,
    driver_last_location: pointSchema,
    driver_last_at: Date,
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" } }
);

deliverySchema.index({ donation_id: 1, created_at: -1 });
deliverySchema.index({ driver_id: 1, status: 1 });

module.exports = mongoose.model("Delivery", deliverySchema);
