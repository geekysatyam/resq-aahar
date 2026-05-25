const Notification = require("../models/Notification");

async function pushNotification(userId, type, message, link = "") {
  try {
    await Notification.create({ user_id: userId, type, message, link });
  } catch (e) {
    console.error("[notify] failed:", e.message);
  }
}

module.exports = { pushNotification };
