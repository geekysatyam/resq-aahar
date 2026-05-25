const mongoose = require("mongoose");
const { randomUUID } = require("crypto");

const articleSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => randomUUID() },
    title: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    excerpt: String,
    body: { type: String, default: "" },
    category: { type: String, default: "News" },
    published: { type: Boolean, default: false },
    published_at: Date,
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" } }
);

articleSchema.index({ published: 1, published_at: -1 });

module.exports = mongoose.model("Article", articleSchema);
