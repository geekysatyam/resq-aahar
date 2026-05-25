const { Resend } = require("resend");

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";
const APP = "ResQaahar";

async function send(to, subject, html) {
  if (!process.env.RESEND_API_KEY) return;
  try {
    await resend.emails.send({ from: FROM, to, subject, html });
  } catch (e) {
    console.error("[email] send failed:", e.message);
  }
}

function btn(href, label) {
  return `<a href="${href}" style="display:inline-block;padding:10px 22px;background:#0f766e;color:#fff;border-radius:6px;text-decoration:none;font-weight:600">${label}</a>`;
}

function wrap(body) {
  return `<div style="font-family:sans-serif;max-width:560px;margin:0 auto;color:#1a1a1a">
    <h2 style="color:#0f766e">${APP}</h2>
    ${body}
    <p style="margin-top:32px;font-size:12px;color:#888">You received this because you have an account on ${APP}.</p>
  </div>`;
}

const clientUrl = () => (process.env.CLIENT_URL || "http://localhost:8080").split(",")[0].trim();

async function sendWelcome(to, name, role) {
  const roleLabel = { DONOR: "Donor", VOLUNTEER: "Volunteer", NGO: "NGO Partner" }[role] || role;
  await send(
    to,
    `Welcome to ${APP}!`,
    wrap(`<p>Hi <strong>${name}</strong>,</p>
    <p>Welcome to ${APP} as a <strong>${roleLabel}</strong>. Together we rescue food and fight hunger.</p>
    ${btn(clientUrl(), "Go to Dashboard")}`)
  );
}

async function sendKycApproved(to, name) {
  await send(
    to,
    `Your NGO is verified on ${APP}`,
    wrap(`<p>Hi <strong>${name}</strong>,</p>
    <p>Great news — your KYC documents have been <strong style="color:#16a34a">approved</strong>. Your NGO is now verified and can receive food donations.</p>
    ${btn(clientUrl(), "Open Dashboard")}`)
  );
}

async function sendKycRejected(to, name) {
  await send(
    to,
    `KYC update required — ${APP}`,
    wrap(`<p>Hi <strong>${name}</strong>,</p>
    <p>Unfortunately your KYC submission was <strong style="color:#dc2626">rejected</strong>. Please re-upload valid documents to get verified.</p>
    ${btn(`${clientUrl()}/dashboard`, "Re-submit Documents")}`)
  );
}

async function sendDonationReceived(to, name, items) {
  const list = Array.isArray(items) && items.length
    ? `<ul>${items.map((i) => `<li>${i.name}${i.quantity_estimate ? ` — ${i.quantity_estimate}` : ""}</li>`).join("")}</ul>`
    : "";
  await send(
    to,
    `Donation listed on ${APP}`,
    wrap(`<p>Hi <strong>${name}</strong>,</p>
    <p>Your food donation has been listed and volunteers nearby have been notified.</p>
    ${list}
    ${btn(`${clientUrl()}/dashboard`, "View Donation")}`)
  );
}

async function sendDeliveryComplete(to, name, ngoName) {
  await send(
    to,
    `Your donation was delivered — ${APP}`,
    wrap(`<p>Hi <strong>${name}</strong>,</p>
    <p>Your food donation has been successfully delivered to <strong>${ngoName}</strong>. Thank you for making a difference! 🎉</p>
    ${btn(`${clientUrl()}/dashboard`, "See Impact")}`)
  );
}

module.exports = {
  sendWelcome,
  sendKycApproved,
  sendKycRejected,
  sendDonationReceived,
  sendDeliveryComplete,
};
