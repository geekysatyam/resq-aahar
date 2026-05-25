const jwt = require("jsonwebtoken");
const User = require("../models/User");

function attachSocketIO(io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("Unauthorized"));
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      
      const user = await User.findById(payload.sub).lean();
      if (!user) return next(new Error("Unauthorized"));
      
      if (user.role === "NGO" && user.kyc_status !== "APPROVED") {
        return next(new Error("Unverified NGO"));
      }

      socket.userId = payload.sub;
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    socket.join(`user:${socket.userId}`);
    socket.emit("connected", { userId: socket.userId });
  });
}

module.exports = { attachSocketIO };
