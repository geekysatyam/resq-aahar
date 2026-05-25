/** Syncs Mongoose indexes (2dsphere, uniques, etc.). */
require("dotenv").config();
require("../models/Index");
const mongoose = require("mongoose");
const { connectMongo } = require("./connect");
const User = require("../models/User");
const Donation = require("../models/Donation");
const Delivery = require("../models/Delivery");
const Article = require("../models/Article");

async function run() {
  if (!process.env.MONGODB_URI) {
    console.error("MONGODB_URI missing. Set it in Backend/.env");
    process.exit(1);
  }

  try {
    await connectMongo();
    await Promise.all([
      User.syncIndexes(),
      Donation.syncIndexes(),
      Delivery.syncIndexes(),
      Article.syncIndexes(),
    ]);
    console.log("MongoDB indexes synced.");
  } catch (e) {
    console.error(e);
    process.exit(1);
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}

run();
