const mongoose = require("mongoose");
const { randomUUID } = require("crypto");

const noticeSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => randomUUID() },
    title: { type: String, required: true, trim: true },
    body: { type: String, default: "" },
    type: { type: String, enum: ["GENERAL", "URGENT", "EVENT"], default: "GENERAL" },
    author_id: { type: String, ref: "User", required: true },
    author_name: { type: String, required: true },
    author_role: { type: String, required: true },
    pinned: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" } }
);

noticeSchema.index({ created_at: -1 });

module.exports = mongoose.model("Notice", noticeSchema);
