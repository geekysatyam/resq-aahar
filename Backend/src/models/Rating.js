const mongoose = require("mongoose");
const { randomUUID } = require("crypto");

const ratingSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => randomUUID() },
    delivery_id: { type: String, required: true, unique: true },
    volunteer_id: { type: String, required: true, index: true },
    ngo_id: { type: String, required: true, index: true },
    punctuality: { type: Number, required: true, min: 1, max: 5 },
    condition: { type: Number, required: true, min: 1, max: 5 },
    behaviour: { type: Number, required: true, min: 1, max: 5 },
    average: { type: Number, required: true },
    note: { type: String, default: "" },
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" } }
);

module.exports = mongoose.model("Rating", ratingSchema);
