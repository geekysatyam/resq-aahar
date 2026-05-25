/** Keep async work alive on Vercel after the HTTP response is sent. */
function runInBackground(promise) {
  const task = Promise.resolve(promise).catch((e) => console.error("[background]", e));

  try {
    const { waitUntil } = require("@vercel/functions");
    if (typeof waitUntil === "function") {
      waitUntil(task);
      return;
    }
  } catch {
    /* @vercel/functions optional locally */
  }

  void task;
}

module.exports = { runInBackground };
