const mongoose = require("mongoose");
const { randomUUID } = require("crypto");

const notificationSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => randomUUID() },
    user_id: { type: String, required: true, index: true },
    type: {
      type: String,
      enum: [
        "DONATION_CLAIMED", "DONATION_EN_ROUTE", "DONATION_DELIVERED", "DONATION_CANCELLED",
        "DONATION_SPOILED", "DONATION_EXPIRED", "BATCH_SUGGESTION",
        "IDLE_WARNING", "DELIVERY_REVOKED", "RATING_RECEIVED",
        "OTP_READY", "DRIVER_NEARBY", "SHORTAGE_ALERT",
        "KYC_APPROVED", "KYC_REJECTED", "SYSTEM",
      ],
      required: true,
    },
    message: { type: String, required: true },
    link: { type: String, default: "" },
    read: { type: Boolean, default: false, index: true },
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" } }
);

notificationSchema.index({ user_id: 1, read: 1, created_at: -1 });

module.exports = mongoose.model("Notification", notificationSchema);
