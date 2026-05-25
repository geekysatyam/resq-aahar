# ResQaahar — setup & API checklist

## What runs where

| Piece | Role | Port (default) |
|--------|------|----------------|
| **MongoDB** | Database | 27017 (default) |
| **Backend** (`Backend/`) | Express API, JWT, Socket.io, uploads | 3001 |
| **Compute** (`Compute/`) | FastAPI: Gemini vision, EXIF, weather TTL, routing math | 8000 |
| **Frontend** (`Frontend/`) | React (Vite) | 8080 |

---

## 1. Database

1. Install **MongoDB** (local or Atlas).
2. Copy `Backend/.env.example` → `Backend/.env` and set **`MONGODB_URI`** (e.g. `mongodb://127.0.0.1:27017/resqaahar`).

```bash
cd Backend
npm install
npm run migrate
npm run seed
```

`npm run migrate` syncs Mongoose indexes (including **2dsphere** on user and donation locations).  
`npm run seed` creates or updates the admin user (see `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env`).  
`npm run seed:demo` inserts **disposable demo users, donations, deliveries, and articles** (Amritsar-area coordinates, password `demo123`). Safe to re-run: it removes previous demo rows first. See **`Backend/DEMO_CREDENTIALS.md`** for the full credential/assignment table; after each run, **`Backend/demo-seed-output.json`** lists the exact MongoDB IDs and links.

---

## 2. Backend environment (`Backend/.env`)

| Variable | Purpose |
|----------|---------|
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | Long random string for tokens |
| `PORT` | Optional; default `3001` |
| `CLIENT_ORIGIN` | e.g. `http://localhost:8080` (CORS + Socket.io) |
| `PYTHON_SERVICE_URL` | `http://127.0.0.1:8000` |
| **`INTERNAL_SERVICE_SECRET`** | Same value as Compute — **required** for calls to Python |

Start:

```bash
cd Backend
npm run dev
```

Check: `GET http://localhost:3001/health` and `GET http://localhost:3001/health/db`

---

## 3. Compute service (Phase 8 — real AI)

Copy `Compute/.env.example` → `Compute/.env`.

| Variable | Purpose |
|----------|---------|
| **`GEMINI_API_KEY`** | **Required** — Google AI Studio / Gemini API |
| **`OPENWEATHER_API_KEY`** | **Required** whenever a photo is classified as needing refrigeration (OpenWeather — Amritsar) |
| **`INTERNAL_SERVICE_SECRET`** | Must match Backend |
| `LENIENT_EXIF=1` | Dev only: skip EXIF / age checks if the browser strips metadata |

**Python:** 3.11–3.14 work. On **Windows + Python 3.14**, Pillow must be **11.2+** (prebuilt wheel); older Pillow pins build from source and fail without zlib. `Compute/requirements.txt` already allows that range.

Install & run:

```bash
cd Compute
python -m venv .venv
.\.venv\Scripts\activate   # Windows (PowerShell: .\.venv\Scripts\Activate.ps1)
pip install -r requirements.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

`Compute/main.py` loads **`Compute/.env`** via `python-dotenv`. Without that, variables like `INTERNAL_SERVICE_SECRET` exist only in the file and **not** in the process — which produced **503** on `/analyze-food-image` in your logs.

Check: `GET http://127.0.0.1:8000/health` (no auth).  
Protected routes need header: `Authorization: Bearer <INTERNAL_SERVICE_SECRET>`.

**External APIs to obtain**

- **Gemini:** [Google AI Studio](https://aistudio.google.com/apikey) — enable billing if the model requires it.
- **OpenWeather:** [OpenWeatherMap API keys](https://openweathermap.org/api) — “Current weather data”.

---

## 4. Frontend (`Frontend/.env`)

| Variable | Example |
|----------|---------|
| `VITE_API_URL` | Optional in dev: omit to use the Vite dev-server proxy (`/api` → backend). Set `http://localhost:3001` if you prefer direct calls. |
| `VITE_SOCKET_URL` | Optional: Socket.io gateway (defaults to `http://localhost:3001` in dev when `VITE_API_URL` is unset). |

```bash
cd Frontend
npm install
npm run dev
```

Open `http://localhost:8080`. Allow **location** in the browser for donor/volunteer flows.

---

## 5. API keys & “left” items

- [ ] MongoDB reachable + `npm run migrate` (index sync) after pull.
- [ ] **Backend** `.env`: `MONGODB_URI`, `JWT_SECRET`, `INTERNAL_SERVICE_SECRET`, `PYTHON_SERVICE_URL`, `CLIENT_ORIGIN`.
- [ ] **Compute** `.env`: `GEMINI_API_KEY`, `OPENWEATHER_API_KEY`, `INTERNAL_SERVICE_SECRET` (same as Backend).
- [ ] **Gemini** model: default `gemini-1.5-flash`; override with `GEMINI_MODEL` if your project uses another vision-capable model.
- [ ] **Donor uploads:** real camera JPEGs keep EXIF; for desktop testing use **`LENIENT_EXIF=1`** on Compute.
- [ ] **Refrigerated** items: without `OPENWEATHER_API_KEY`, Analyze returns **503** after Gemini (by design).

---

## 6. Quick demo flow

**Fast path (simulated data):** after `migrate` + `seed`, run `npm run seed:demo`. Log in as `donor1@demo.resqaahar.local`, `volunteer1@demo.resqaahar.local`, or `ngo1@demo.resqaahar.local` (password `demo123`) and explore listings, inbound deliveries, and map/OTP flows without registering from scratch.

**Full path (real AI listing):**

1. Login as **admin** (seed) → approve **NGO** KYC.
2. Register **NGO** (upload doc) → admin approves.
3. Register **donor** + **volunteer**; ensure **location** is set.
4. Donor lists food (photo) → Compute analyzes with Gemini → Backend saves donation.
5. Volunteer claims → QR → OTP → complete.

---

## Phase note (Master.md)

Your **Master.md** specifies **Phase 8: True AI Integration** in `Compute/main.py` (Gemini + OpenWeather TTL + strict EXIF). Gamification, sockets, and routing live in **Backend** + **Frontend**. For the database, use **`npm run migrate`** (MongoDB index sync) on a fresh environment — there is no SQL migration step.
