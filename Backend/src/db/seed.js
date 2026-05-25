require("dotenv").config();
require("../models/Index");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const User = require("../models/User");
const { connectMongo } = require("./connect");

async function run() {
  if (!process.env.MONGODB_URI) {
    console.error("MONGODB_URI missing");
    process.exit(1);
  }
  const email = process.env.ADMIN_EMAIL || "admin@resqaahar.local";
  const password = process.env.ADMIN_PASSWORD || "admin123";
  const hash = await bcrypt.hash(password, 10);

  try {
    await connectMongo();
    const updated = await User.findOneAndUpdate(
      { email: email.toLowerCase(), role: "ADMIN" },
      { $set: { password_hash: hash, updated_at: new Date() } }
    );
    if (updated) {
      console.log("Admin password updated:", email);
    } else {
      await User.create({
        role: "ADMIN",
        name: "Platform Admin",
        email: email.toLowerCase(),
        password_hash: hash,
        kyc_status: "APPROVED",
      });
      console.log("Admin created:", email);
    }
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
