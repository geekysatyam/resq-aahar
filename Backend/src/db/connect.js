const mongoose = require("mongoose");

async function connectMongo() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not set. Copy Backend/.env.example to Backend/.env.");
  }
  mongoose.set("strictQuery", true);
  await mongoose.connect(uri);
  const dbName = mongoose.connection.db?.databaseName;
  console.log(`[db] MongoDB connected → database "${dbName}"`);
  if (!dbName || dbName === "test") {
    console.warn(
      '[db] Tip: If you use Atlas, put the DB name in MONGODB_URI (e.g. ...mongodb.net/resqaahar?...) or data lands in "test".'
    );
  }
}

module.exports = { connectMongo, mongoose };
