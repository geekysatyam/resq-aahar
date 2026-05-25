const { GoogleGenerativeAI } = require("@google/generative-ai");
const ExifReader = require("exifreader");
const axios = require("axios");
const fs = require("fs");

const AMRITSAR_LAT = 31.634;
const AMRITSAR_LON = 74.8723;

const GEMINI_PROMPT =
  'You are an AI for a food rescue app in India. Analyze this food image. You must return ONLY a valid JSON object matching this schema: {"items": [{"name": "string", "qty": "number or descriptive string"}], "requires_refrigeration": boolean}. Do not include markdown formatting or backticks in the response.';

// ── EXIF liveness check ──────────────────────────────────────────────────────

function parseExifDate(s) {
  const m = String(s).trim().match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/);
  if (!m) return null;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]));
}

function exifCheck(imageBytes) {
  if (process.env.LENIENT_EXIF === "1") return;
  let tags;
  try {
    tags = ExifReader.load(imageBytes, { expanded: false });
  } catch {
    throw new Error("Missing or unreadable EXIF metadata (liveness check). Use device camera capture.");
  }
  if (!tags || Object.keys(tags).length === 0) {
    throw new Error("Missing EXIF metadata (liveness check). Use device camera capture.");
  }
  const dtRaw = tags.DateTimeOriginal?.description || tags.DateTime?.description;
  if (!dtRaw) {
    throw new Error("Missing capture timestamp in EXIF (possible non-camera image).");
  }
  const captured = parseExifDate(dtRaw);
  if (!captured) {
    throw new Error("Could not parse image capture time from EXIF.");
  }
  if (captured < new Date(Date.now() - 2 * 60 * 60 * 1000)) {
    throw new Error("Image is too old. Please take a live photo.");
  }
  const software = (tags.Software?.description || "").toLowerCase();
  if (["photoshop", "gimp", "canva", "pixelmator", "affinity"].some((b) => software.includes(b))) {
    throw new Error("Image editing software detected in EXIF.");
  }
}

// ── Weather + expiry ─────────────────────────────────────────────────────────

async function fetchAmritsarTempC() {
  const key = (process.env.OPENWEATHER_API_KEY || "").trim();
  if (!key) throw new Error("OPENWEATHER_API_KEY is required for refrigerated donations");
  const res = await axios.get("https://api.openweathermap.org/data/2.5/weather", {
    params: { lat: AMRITSAR_LAT, lon: AMRITSAR_LON, appid: key, units: "metric" },
    timeout: 20_000,
  });
  return parseFloat(res.data.main.temp);
}

async function computeExpiryTime(requiresRefrigeration) {
  if (!requiresRefrigeration) return new Date(Date.now() + 12 * 60 * 60 * 1000);
  const tempC = await fetchAmritsarTempC();
  return new Date(Date.now() + (tempC > 35 ? 45 * 60 * 1000 : 4 * 60 * 60 * 1000));
}

// ── Gemini vision ────────────────────────────────────────────────────────────

function stripJsonFences(text) {
  const t = text.trim();
  if (t.includes("```")) {
    const parts = t.split("```");
    if (parts.length >= 2) return parts[1].replace(/^json\s*/i, "").trim();
  }
  return t;
}

function normalizeGeminiPayload(parsed) {
  const items = [];
  let totalWeightHint = 0;
  for (const it of parsed.items || []) {
    if (!it || typeof it !== "object") continue;
    const name = String(it.name || "Food").trim() || "Food";
    const qty = it.qty ?? "";
    items.push({ name, quantity_estimate: qty != null ? String(qty).trim() : "" });
    if (typeof qty === "number") totalWeightHint += qty;
  }
  if (!items.length) items.push({ name: "Food", quantity_estimate: "" });
  const weight_kg = Math.max(0.5, Math.min(500, totalWeightHint > 0 ? totalWeightHint : 1.0));
  return { items, requires_refrigeration: Boolean(parsed.requires_refrigeration), weight_kg };
}

async function geminiAnalyze(imageBytes, mimeType) {
  const key = (process.env.GEMINI_API_KEY || "").trim();
  if (!key) throw new Error("GEMINI_API_KEY is not configured");

  const genAI = new GoogleGenerativeAI(key);
  const model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL || "gemini-2.5-flash" });

  const result = await model.generateContent([
    GEMINI_PROMPT,
    { inlineData: { data: imageBytes.toString("base64"), mimeType: mimeType || "image/jpeg" } },
  ]);

  const text = (result.response.text() || "").trim();
  if (!text) throw new Error("Gemini returned an empty response");

  let raw;
  try {
    raw = JSON.parse(stripJsonFences(text));
  } catch (e) {
    throw new Error(`Gemini did not return valid JSON: ${e.message}`);
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Gemini JSON must be an object");
  }
  return normalizeGeminiPayload(raw);
}

// ── TSP route optimizer ──────────────────────────────────────────────────────

function routeDistance(pts, order) {
  let total = 0;
  for (let i = 0; i < order.length - 1; i++) {
    const a = pts[order[i]];
    const b = pts[order[i + 1]];
    const dy = (a[0] - b[0]) * 111_000;
    const dx = (a[1] - b[1]) * 82_000;
    total += Math.sqrt(dx * dx + dy * dy);
  }
  return total;
}

function* permutations(arr) {
  if (arr.length <= 1) { yield [...arr]; return; }
  for (let i = 0; i < arr.length; i++) {
    const rest = [...arr.slice(0, i), ...arr.slice(i + 1)];
    for (const p of permutations(rest)) yield [arr[i], ...p];
  }
}

// ── Public API ───────────────────────────────────────────────────────────────

async function analyzeFoodImage(filePathOrUrl) {
  try {
    let imageBytes;
    let mimeType = "image/jpeg";

    if (filePathOrUrl.startsWith("http")) {
      const res = await axios.get(filePathOrUrl, { responseType: "arraybuffer", timeout: 30_000 });
      imageBytes = Buffer.from(res.data);
      const ct = (res.headers["content-type"] || "").split(";")[0].trim();
      if (ct.startsWith("image/")) mimeType = ct;
    } else {
      imageBytes = fs.readFileSync(filePathOrUrl);
    }

    if (imageBytes.length > 20 * 1024 * 1024) return { error: "File too large" };

    try {
      exifCheck(imageBytes);
    } catch (e) {
      return { error: e.message };
    }

    const parsed = await geminiAnalyze(imageBytes, mimeType);

    let expiry;
    try {
      expiry = await computeExpiryTime(parsed.requires_refrigeration);
    } catch {
      expiry = new Date(Date.now() + 4 * 60 * 60 * 1000);
    }

    return { data: { ...parsed, expiry_time: expiry.toISOString() } };
  } catch (e) {
    console.error("[compute] analyzeFoodImage error:", e.message);
    return { data: null, offline: true };
  }
}

async function computeRoute({ start, stops = [], end } = {}) {
  const pts = [];
  if (start?.lat == null) return { legs: [], polyline: [] };
  pts.push([parseFloat(start.lat), parseFloat(start.lng)]);
  for (const s of stops) {
    if (s?.lat != null) pts.push([parseFloat(s.lat), parseFloat(s.lng)]);
  }
  const hasEnd = end?.lat != null;
  if (hasEnd) pts.push([parseFloat(end.lat), parseFloat(end.lng)]);

  if (pts.length < 2) {
    return { legs: pts.map((_, i) => i), polyline: pts.map((p) => [p[0], p[1]]) };
  }

  let bestOrder = null;
  let bestDist = Infinity;

  if (hasEnd && pts.length >= 3) {
    const n = pts.length;
    const middle = Array.from({ length: n - 2 }, (_, i) => i + 1);
    for (const perm of permutations(middle)) {
      const order = [0, ...perm, n - 1];
      const d = routeDistance(pts, order);
      if (d < bestDist) { bestDist = d; bestOrder = order; }
    }
  } else {
    const others = pts.map((_, i) => i).filter((i) => i !== 0);
    for (const perm of permutations(others)) {
      const order = [0, ...perm];
      const d = routeDistance(pts, order);
      if (d < bestDist) { bestDist = d; bestOrder = order; }
    }
  }

  const orderedPts = bestOrder.map((i) => pts[i]);
  return { legs: bestOrder, polyline: orderedPts.map((p) => [p[0], p[1]]) };
}

module.exports = { analyzeFoodImage, computeRoute };
