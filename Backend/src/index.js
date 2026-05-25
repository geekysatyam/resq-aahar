require("dotenv").config();
require("./models/Index");
const http = require("http");
const mongoose = require("mongoose");
const { Server } = require("socket.io");
const { createApp } = require("./app");
const { connectMongo } = require("./db/connect");
const { attachSocketIO } = require("./socket/io");
const { startCronJobs } = require("./jobs/cron");

if (!process.env.JWT_SECRET) {
  console.warn("[resqaahar] JWT_SECRET is not set — auth will fail.");
}

const app = createApp();
const PORT = Number(process.env.PORT) || 3001;
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_ORIGIN || true,
    methods: ["GET", "POST"],
  },
});

attachSocketIO(io);
app.set("io", io);

async function main() {
  try {
    await connectMongo();
  } catch (e) {
    console.error("[db] Failed to connect:", e.message);
    process.exit(1);
  }

  startCronJobs(io);

  server.listen(PORT, () => {
    console.log(`ResQaahar gateway + socket.io on http://localhost:${PORT}`);
  });
}

main();

process.on("SIGINT", async () => {
  await mongoose.disconnect().catch(() => {});
  process.exit(0);
});
