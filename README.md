# ResQaahar — Food Rescue Platform

> Connecting surplus food donors with verified NGOs through volunteers — Amritsar, Punjab.

---

## Architecture Overview

| Service | Role | Default Port |
|---------|------|-------------|
| **MongoDB** | Database (Atlas or local) | 27017 |
| **Backend** (`Backend/`) | Express API, JWT auth, Socket.io, file uploads | 3001 |
| **Compute** (`Compute/`) | FastAPI — Gemini vision, EXIF validation, weather TTL | 8000 |
| **Frontend** (`Frontend/`) | React 18 + Vite + shadcn/ui | 8080 |

**Flow:** Donor uploads food photo → Compute AI analyzes → Backend creates donation → Volunteer claims → QR scan at pickup → OTP at NGO dropoff → delivery complete.

---

## Quick Start

### 1. Prerequisites

- Node.js 18+
- Python 3.11–3.14
- MongoDB (local or Atlas)
- Gemini API key (Google AI Studio)
- OpenWeatherMap API key (for refrigerated item TTL)

### 2. Backend

```bash
cd Backend
npm install
cp .env.example .env        # fill in values (see table below)
npm run migrate             # sync 2dsphere + other indexes
npm run seed                # create admin account
npm run seed:full           # load full demo dataset (all roles + states)
npm run dev
```

`GET http://localhost:3001/health` → `{ ok: true }`

**Backend `.env` variables:**

| Variable | Purpose |
|----------|---------|
| `MONGODB_URI` | e.g. `mongodb://127.0.0.1:27017/resqaahar` |
| `JWT_SECRET` | Long random string |
| `PORT` | Optional; default `3001` |
| `CLIENT_ORIGIN` | e.g. `http://localhost:8080` |
| `PYTHON_SERVICE_URL` | e.g. `http://127.0.0.1:8000` |
| `INTERNAL_SERVICE_SECRET` | Shared secret with Compute service |
| `ADMIN_EMAIL` | Admin account email |
| `ADMIN_PASSWORD` | Admin account password |

### 3. Compute Service

```bash
cd Compute
python -m venv .venv
.\.venv\Scripts\Activate.ps1    # Windows PowerShell
pip install -r requirements.txt
cp .env.example .env            # add GEMINI_API_KEY, OPENWEATHER_API_KEY
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

**Compute `.env` variables:**

| Variable | Purpose |
|----------|---------|
| `GEMINI_API_KEY` | Google AI Studio — vision model |
| `OPENWEATHER_API_KEY` | Amritsar weather for refrigeration TTL |
| `INTERNAL_SERVICE_SECRET` | Must match Backend |
| `LENIENT_EXIF=1` | Dev only — skip EXIF age check for desktop testing |

`GET http://127.0.0.1:8000/health` → no auth required.

### 4. Frontend

```bash
cd Frontend
npm install
npm run dev
```

Open `http://localhost:8080`. Allow **location** in browser for geo features.

---

## Demo Credentials

> Run `npm run seed:full` from `Backend/` to populate all demo data.
> All demo accounts use password: **`Demo@123`**

| Role | Email | Notes |
|------|-------|-------|
| **SUPER_ADMIN** | `superadmin@resqaahar.local` | Platform config panel |
| **ADMIN** | value of `ADMIN_EMAIL` env | KYC queue, user management, articles |
| **Donor** (Bakery · Gold · Verified) | `arjun.bakery@demo.local` | 520 pts, 3 badges, streak 12 |
| **Donor** (Restaurant · Silver) | `golden.sweets@demo.local` | 180 pts, 1 badge |
| **Donor** (Household · Bronze) | `priya.home@demo.local` | 30 pts, no badges |
| **Volunteer** (Bike · Gold · ONLINE) | `ravi.rider@demo.local` | Rep 4.7, 27 deliveries |
| **Volunteer** (Car · Silver · BUSY) | `simran.driver@demo.local` | Rep 4.2, 11 deliveries |
| **Volunteer** (Van · Bronze · OFFLINE) | `jaspreet.van@demo.local` | Rep 3.8, 3 deliveries |
| **NGO** (APPROVED · healthy capacity) | `hope.shelter@demo.local` | 85/300 kg, trust 4.8 |
| **NGO** (APPROVED · near capacity + shortage) | `guru.nanak.sewa@demo.local` | 440/500 kg, shortage_mode ON |
| **NGO** (PENDING KYC) | `new.ngo@demo.local` | KYC wall active |

**Seeded states:**
- Donations: PENDING ×3 (green/amber/red expiry), CLAIMED ×1, IN_TRANSIT ×2, DELIVERED ×3, SPOILED ×1, CANCELLED ×1
- Deliveries: ACCEPTED ×1, EN_ROUTE_NGO ×2, COMPLETED ×2, REVOKED_IDLE ×1
- QR tokens for active deliveries printed to console after seed

---

## User Roles & Permissions

| Role | Access |
|------|--------|
| `DONOR` | Log surplus food, view own donations, download PDF certificate, leaderboard |
| `VOLUNTEER` | Claim pickups, QR scan, OTP completion, availability toggle |
| `NGO` | Inbound deliveries, capacity control, food preferences, shortage mode toggle, rate volunteers |
| `ADMIN` | KYC approval, user management, donation moderation, article CMS, donor badge grant, volunteer ratings |
| `SUPER_ADMIN` | All admin + platform config (welcome banner, radii, points, grace period, maintenance mode) |

---

## API Reference

All endpoints under `http://localhost:3001`. JWT passed as `Authorization: Bearer <token>`.

### Auth

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/register` | — | Register new user |
| POST | `/api/login` | — | Login → returns JWT |
| GET | `/api/me` | JWT | Current user profile (all Plan B fields) |
| PATCH | `/api/me/availability` | JWT (VOLUNTEER) | Toggle ONLINE/OFFLINE/BUSY |
| PATCH | `/api/me/shortage` | JWT (NGO) | Toggle shortage mode |
| PATCH | `/api/me/profile` | JWT | Update donor_type, vehicle_type, food_type_preferences, operating_hours, phone |
| GET | `/api/me/certificate` | JWT (DONOR) | Download Carbon Credit PDF |

### Donations

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/donations` | JWT (DONOR) | Create donation (with AI analysis) |
| GET | `/api/donations/my` | JWT (DONOR) | Donor's own donations |
| GET | `/api/donations/nearby` | JWT (VOLUNTEER) | Nearby PENDING donations |
| PATCH | `/api/donations/:id/cancel` | JWT (DONOR) | Cancel donation (5-min grace period — no penalty) |
| POST | `/api/donations/:id/rate-volunteer` | JWT (NGO) | Rate volunteer after delivery (1-5 per axis) |

### Deliveries

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/deliveries/claim` | JWT (VOLUNTEER) | Claim a PENDING donation |
| POST | `/api/deliveries/:id/confirm-pickup` | JWT (VOLUNTEER) | QR scan at donor location |
| POST | `/api/deliveries/:id/complete-dropoff` | JWT (VOLUNTEER) | OTP at NGO, GPS geofence check |
| GET | `/api/deliveries/my` | JWT (VOLUNTEER) | Volunteer's delivery history |
| GET | `/api/deliveries/inbound-ngo` | JWT (NGO) | Inbound deliveries for this NGO |

### KYC

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/kyc/upload` | JWT (NGO) | Upload KYC document |
| POST | `/api/admin/kyc/:id` | JWT (ADMIN) | Approve or reject with reason |
| GET | `/api/admin/kyc/pending` | JWT (ADMIN) | KYC queue |

### Admin

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/admin/stats` | JWT (ADMIN) | Platform stats (7 metrics) |
| GET | `/api/admin/users` | JWT (ADMIN) | Searchable/role-filtered user list |
| PATCH | `/api/admin/users/:id/status` | JWT (ADMIN) | Deactivate / reactivate user |
| PATCH | `/api/admin/users/:id/verify-badge` | JWT (ADMIN) | Grant/revoke verified badge |
| GET | `/api/admin/users/:id/ratings` | JWT (ADMIN) | Volunteer rating history |
| GET | `/api/admin/donations/flagged` | JWT (ADMIN) | Paginated SPOILED + CANCELLED list |

### Public / No Auth

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/stats/public` | — | Platform KPI totals |
| GET | `/api/activity/recent` | — | Last 8 completed deliveries (anonymised) |
| GET | `/api/ngos/public` | — | NGO directory (approved, capacity info) |
| GET | `/api/leaderboard` | — | `?role=DONOR\|VOLUNTEER&period=alltime\|month\|week` |
| GET | `/api/articles` | — | Published articles |
| GET | `/api/users/profile/:id` | — | Public donor CSR profile |

### Notifications

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/notifications` | JWT | User's notifications |
| PATCH | `/api/notifications/read-all` | JWT | Mark all read |
| PATCH | `/api/notifications/:id/read` | JWT | Mark single read |

### Community Notices

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/community/notices` | — | Paginated notices (pinned first) |
| POST | `/api/community/notices` | JWT (ADMIN/SUPER_ADMIN/NGO) | Post notice |
| DELETE | `/api/community/notices/:id` | JWT (ADMIN/SUPER_ADMIN) | Delete notice |
| PATCH | `/api/community/notices/:id/pin` | JWT (ADMIN/SUPER_ADMIN) | Pin/unpin notice |

### Super Admin

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/superadmin/config` | JWT (SUPER_ADMIN) | Get platform config |
| PATCH | `/api/superadmin/config` | JWT (SUPER_ADMIN) | Update platform config |

### Health

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/health` | — | Service liveness |
| GET | `/health/db` | — | MongoDB connectivity |

---

## Data Models

### User (all roles share one collection)

| Field | Type | Notes |
|-------|------|-------|
| `_id` | String (UUID) | |
| `role` | Enum | DONOR, VOLUNTEER, NGO, ADMIN, SUPER_ADMIN |
| `email`, `name`, `phone` | String | |
| `password_hash` | String | bcrypt |
| `kyc_status` | Enum | PENDING, APPROVED, REJECTED |
| `kyc_rejection_reason` | String | Set by admin on rejection |
| `points`, `monthly_points`, `weekly_deliveries` | Number | Gamification |
| `streak_days`, `last_active_date` | Number/Date | Daily streak |
| `badges` | Array | `{ id, name, earned_at }` |
| `location` | GeoJSON Point | 2dsphere indexed |
| **Donor fields** | | `donor_type`, `verified_badge`, `preferred_pickup_window`, `average_weekly_kg` |
| **Volunteer fields** | | `vehicle_type`, `availability_status`, `service_radius_km`, `total_deliveries`, `reputation_score`, `aadhaar_verified` |
| **NGO fields** | | `capacity_status`, `max_capacity_kg`, `current_inventory_kg`, `max_daily_intake_kg`, `food_type_preferences`, `operating_hours`, `trust_score`, `beneficiary_count`, `shortage_mode`, `capacity_uptime_days` |

### Donation

| Field | Type | Notes |
|-------|------|-------|
| `donor_id` | ref User | |
| `status` | Enum | PENDING → CLAIMED → IN_TRANSIT → DELIVERED \| SPOILED \| CANCELLED |
| `ai_payload` | Object | `{ items, requires_refrigeration, weight_kg }` |
| `pickup_qr_hash` | String | SHA-256 of raw QR token |
| `expiry_time` | Date | AI-calculated from food type + temp |
| `co2_saved` | Number | kg CO₂ equivalent |
| `pickup_location` | GeoJSON Point | |

### Delivery

| Field | Type | Notes |
|-------|------|-------|
| `donation_id` | ref Donation | |
| `driver_id` | ref User (VOLUNTEER) | |
| `ngo_id` | ref User (NGO) | |
| `status` | Enum | ACCEPTED → EN_ROUTE_NGO → COMPLETED \| REVOKED_IDLE |
| `dropoff_otp` | String | 4-digit OTP shown to NGO |
| `route_polyline` | Array | `[[lat,lng], ...]` |
| `driver_last_location` | GeoJSON Point | |
| `claimed_at`, `picked_up_at`, `delivered_at` | Date | |

### Notification

| Field | Type |
|-------|------|
| `user_id` | ref User |
| `type` | String (DONATION_CLAIMED, DRIVER_NEARBY, IDLE_WARNING, etc.) |
| `message` | String |
| `read` | Boolean |

### Rating

| Field | Type | Notes |
|-------|------|-------|
| `delivery_id` | ref Delivery | |
| `volunteer_id` | ref User | |
| `ngo_id` | ref User | |
| `punctuality`, `condition`, `behaviour` | Number (1–5) | |
| `average` | Number | mean of axes |

### Notice

| Field | Type | Notes |
|-------|------|-------|
| `title`, `body` | String | |
| `type` | Enum | GENERAL, URGENT, EVENT |
| `author_id`, `author_name`, `author_role` | String | |
| `pinned` | Boolean | Pinned notices sorted first |

### PlatformConfig (singleton `_id: "singleton"`)

| Field | Default |
|-------|---------|
| `welcome_banner` | "Rescuing Food. Nourishing Lives — Amritsar." |
| `max_volunteer_radius_km` | 25 |
| `min_donation_kg` | 0.5 |
| `points_per_delivery` | 20 |
| `points_per_kg` | 5 |
| `grace_period_minutes` | 5 |
| `maintenance_mode` | false |
| `maintenance_message` | "" |
| `contact_email` | "hello@resqaahar.org" |

---

## Gamification

### Rank Thresholds

| Role | Bronze | Silver | Gold |
|------|--------|--------|------|
| Donor | 0–100 → *Annadata* | 101–499 → *Maha-Annadata* | 500+ → *Sustenance Partner* |
| Volunteer | 0–100 → *Community Rider* | 101–499 → *ResQaahar Vanguard* | 500+ → *Golden Courier* |

### Points Events

| Action | Delta |
|--------|-------|
| Delivery completed (Donor) | +10 |
| Delivery completed (Volunteer) | +20 |
| Cancel donation (driver assigned, outside 5-min grace) | −15 |
| Idle revoke (volunteer didn't move) | −10 |
| Floor | 0 (never negative) |

### Cancellation Grace Period

Donors can cancel a donation within **5 minutes** of creation with no point penalty, even if a volunteer has already claimed it. After 5 minutes, −15 points applies.

---

## Real-Time Events (Socket.io)

| Event | Direction | Trigger |
|-------|-----------|---------|
| `ngo_shortage` | Server → all | NGO toggles shortage mode ON |
| `idle_warning` | Server → volunteer | Cron detects volunteer hasn't moved in 10 min |
| `dropoff_otp_ready` | Server → NGO room | Volunteer enters NGO geofence |
| `donation_cancelled` | Server → volunteer | Donor cancels while delivery is active |

---

## Cron Jobs

| Schedule | Job |
|----------|-----|
| Daily midnight | Streak check — increment or reset `streak_days` |
| Every Monday midnight | Reset `weekly_deliveries` |
| 1st of month midnight | Reset `monthly_points` |
| Nightly | Increment `capacity_uptime_days` for NGOs with `capacity_status=true` |

---

## Frontend Routes

| Path | Component | Auth |
|------|-----------|------|
| `/` | Homepage (9 sections) | Public |
| `/login` | Login + Register tabs | Public |
| `/leaderboard` | Role+period leaderboard | Public |
| `/community` | Community notice board | Public (post requires auth) |
| `/donor/:id` | Public CSR profile | Public |
| `/dashboard` | Role-based dashboard | JWT required |
| `/dashboard/log-surplus` | Donor — log food | DONOR |
| `/dashboard/stats` | Donor/NGO/Volunteer stats | Role |
| `/dashboard/tracking` | Donor donation tracking | DONOR |
| `/dashboard/pickups` | Volunteer nearby feed | VOLUNTEER |
| `/dashboard/active` | Volunteer active delivery | VOLUNTEER |
| `/dashboard/inbound` | NGO inbound deliveries | NGO |
| `/dashboard/profile` | NGO profile editor | NGO |

---

## Sprint History

| Sprint | Status | Scope |
|--------|--------|-------|
| 1 — Foundation | ✅ Done | Schema upgrades, 10 new API routes, 4 cron jobs, full seed |
| 2 — Homepage | ✅ Done | 9 homepage sections (Hero, KPI, Activity Feed, NGO Dir, Leaderboard Preview, Articles, CTA, Footer) |
| 3 — Dashboards | ✅ Done | Donor, Volunteer, NGO, Admin dashboards — all Plan B features |
| 4 — Advanced | ✅ Done | Grace period, PDF certificate, /leaderboard, /community, /donor/:id, SUPER_ADMIN config, admin badge + ratings panels |

---

## Geographical Reference (Amritsar)

All demo users and donations are seeded within ~3 km of each other in central Amritsar:

| Location | Lat | Lng | User |
|----------|-----|-----|------|
| Hall Bazaar / Model Town | 31.6412 | 74.8575 | Arjun Bakery (Donor 1) |
| Near Town Hall | 31.6350 | 74.8690 | Golden Sweets (Donor 2) |
| Ranjit Avenue | 31.6480 | 74.8510 | Priya Home (Donor 3) |
| Hope Shelter (Golden Temple area) | 31.6340 | 74.8723 | NGO 1 |
| Guru Nanak Sewa (near Golden Temple) | 31.6280 | 74.8800 | NGO 2 |
| Lawrence Road | 31.6420 | 74.8650 | New Hope Society (NGO 3) |
| Mid-city | 31.6370 | 74.8640 | Ravi Singh (Volunteer 1) |
| Near NGO 2 | 31.6300 | 74.8700 | Simran Kaur (Volunteer 2) |
| Near Donor 1 | 31.6430 | 74.8580 | Jaspreet Dhillon (Volunteer 3) |
