# 🍱 ResQaahar — Full Project Context & Architecture

> **ResQaahar** ("रेस्क्यू आहार" — *Rescue Food*) is a three-tier, real-time food-rescue platform that
> connects surplus-food **Donors** (bakeries, restaurants, households) with **Volunteers** (drivers)
> who collect and deliver to **NGOs** (shelters, hostels). An **Admin** approves NGO KYC and manages
> content. The system is geographically centred on **Amritsar, India**.

---

## Table of Contents

1. [High-Level Architecture](#1-high-level-architecture)
2. [Service Ports & Environment Variables](#2-service-ports--environment-variables)
3. [Database Schema (MongoDB / Mongoose)](#3-database-schema-mongodb--mongoose)
4. [Backend API — Full Endpoint Reference](#4-backend-api--full-endpoint-reference)
5. [WebSocket Events (Socket.io)](#5-websocket-events-socketio)
6. [Background Jobs (Cron)](#6-background-jobs-cron)
7. [Compute Service (FastAPI / Gemini AI)](#7-compute-service-fastapi--gemini-ai)
8. [Frontend Architecture](#8-frontend-architecture)
9. [Component Tree](#9-component-tree)
10. [Gamification System](#10-gamification-system)
11. [Data-Flow / Sequence Diagrams](#11-data-flow--sequence-diagrams)
12. [Geofencing & Routing Logic](#12-geofencing--routing-logic)
13. [Security Design](#13-security-design)
14. [Tech-Stack Summary](#14-tech-stack-summary)
15. [Quick-Start Checklist](#15-quick-start-checklist)

---

## 1. High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         CLIENT BROWSER (React/Vite)                     │
│  Port 8080  |  React 18 + TypeScript + Tailwind + shadcn/ui             │
│  TanStack Query · React Router v6 · Socket.io-client · React-Leaflet   │
│  react-qr-code · @yudiel/react-qr-scanner                              │
└─────────────────────────┬────────────────────────────────────┬──────────┘
                          │  REST /api/*                        │  WS
                          ▼                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    BACKEND  (Node.js / Express)                         │
│  Port 3001  |  resqaahar-gateway                                        │
│  JWT Auth · Multer file uploads · Socket.io server · node-cron         │
│  Mongoose ORM  <-->  MongoDB  (Port 27017)                             │
│                                                                         │
│   Routes            Middleware           Utils / Jobs                   │
│  /api/auth          auth.js (JWT)        cron.js (spoil / idle revoke) │
│  /api/donations     requireRole.js       notifyPickups.js               │
│  /api/deliveries    isVerifiedNGO.js     gamification.js               │
│  /api/kyc                               geo.js (Haversine, 50m fence)  │
│  /api/admin                             cryptoQr.js                    │
│  /api/me/*                                                              │
│  /api/ngos/*                                                            │
│  /api/donors/*                                                          │
│  /api/stats/public                                                      │
│  /api/articles                                                          │
│                         │ INTERNAL HTTP                                 │
│                         ▼  Bearer <INTERNAL_SERVICE_SECRET>             │
└─────────────────────────┬───────────────────────────────────────────────┘
                          │
┌─────────────────────────▼───────────────────────────────────────────────┐
│                  COMPUTE SERVICE (Python / FastAPI)                     │
│  Port 8000  |  resqaahar-compute                                        │
│  Gemini Vision API  ·  OpenWeather API  ·  EXIF liveness check         │
│  TSP route solver (brute-force permutations, up to ~8 stops)           │
│                                                                         │
│  POST /analyze-food-image   -->  AI classification + expiry TTL         │
│  POST /compute-route        -->  Optimised polyline (lat/lng list)       │
│  GET  /health               -->  No auth                                 │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Service Ports & Environment Variables

| Service | Default Port | Config File |
|---------|-------------|-------------|
| MongoDB | 27017 | — |
| Backend (Express) | **3001** | `Backend/.env` |
| Compute (FastAPI) | **8000** | `Compute/.env` |
| Frontend (Vite) | **8080** | `Frontend/.env` |

### Backend/.env

| Variable | Required | Description |
|----------|----------|-------------|
| `MONGODB_URI` | YES | e.g. `mongodb://127.0.0.1:27017/resqaahar` |
| `JWT_SECRET` | YES | Long random string for JWT signing (7-day tokens) |
| `INTERNAL_SERVICE_SECRET` | YES | Shared secret with Compute service |
| `PYTHON_SERVICE_URL` | YES | `http://127.0.0.1:8000` |
| `CLIENT_ORIGIN` | YES | e.g. `http://localhost:8080` (CORS + Socket.io) |
| `PORT` | NO | Default `3001` |
| `ADMIN_EMAIL` | Seed only | Admin user email |
| `ADMIN_PASSWORD` | Seed only | Admin user password |

### Compute/.env

| Variable | Required | Description |
|----------|----------|-------------|
| `GEMINI_API_KEY` | YES | Google AI Studio key |
| `OPENWEATHER_API_KEY` | YES | Required for refrigerated items (Amritsar weather) |
| `INTERNAL_SERVICE_SECRET` | YES | Must match Backend value exactly |
| `GEMINI_MODEL` | NO | Default `gemini-2.5-flash` |
| `LENIENT_EXIF` | NO | Set `1` for desktop testing (skips EXIF checks) |

### Frontend/.env

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_API_URL` | NO | Optional; omit in dev to use Vite proxy `/api` to `:3001` |
| `VITE_SOCKET_URL` | NO | Default `http://localhost:3001` in dev |

---

## 3. Database Schema (MongoDB / Mongoose)

All `_id` fields use **UUID v4 strings** (via `crypto.randomUUID()`), not ObjectId.

### 3.1 User Collection

```
Collection: users
```

| Field | Type | Constraints / Notes |
|-------|------|---------------------|
| `_id` | String (UUID) | Primary key |
| `role` | String enum | `DONOR` / `VOLUNTEER` / `NGO` / `ADMIN` |
| `name` | String | Required |
| `email` | String | Required, unique, lowercase, trimmed |
| `password_hash` | String | bcrypt, 10 salt rounds |
| `phone` | String | Optional |
| `location` | GeoJSON Point | `{ type: "Point", coordinates: [lng, lat] }` |
| `kyc_status` | String enum | `PENDING` / `APPROVED` / `REJECTED` — default `PENDING` |
| `kyc_doc_url` | String | Relative URL to uploaded document file |
| `capacity_status` | Boolean | NGO: `true` = accepting food. Default `true` |
| `max_capacity_kg` | Number | NGO storage ceiling. Default `500` |
| `current_inventory_kg` | Number | Current on-hand weight. Default `0` |
| `points` | Number | Gamification points. Default `0` |
| `created_at` | Date | Auto (timestamps) |
| `updated_at` | Date | Auto (timestamps) |

**Indexes:**
- `{ location: "2dsphere" }` (sparse) — powers `$geoNear` queries
- `{ role: 1 }` — role-based filtering

**Business rules:**
- On registration: NGO gets `kyc_status = PENDING`; DONOR and VOLUNTEER get `APPROVED` immediately.
- `capacity_status = false` removes NGO from volunteer radar (circuit breaker).
- `current_inventory_kg` is incremented atomically at each completed delivery via `$inc`.

---

### 3.2 Donation Collection

```
Collection: donations
```

| Field | Type | Constraints / Notes |
|-------|------|---------------------|
| `_id` | String (UUID) | Primary key |
| `donor_id` | String (ref User) | Required; indexed |
| `image_url` | String | Relative URL e.g. `/uploads/donation-xxx.jpg` |
| `ai_payload` | Mixed (JSON) | Output from Gemini: `{ items, requires_refrigeration, weight_kg, expiry_time }` |
| `requires_refrigeration` | Boolean | Copied from `ai_payload.requires_refrigeration` |
| `pickup_qr_hash` | String | SHA-256 hash of `pickup_qr_raw` token; unique |
| `status` | String enum | `PENDING` -> `CLAIMED` -> `IN_TRANSIT` -> `DELIVERED` / `SPOILED` / `CANCELLED` |
| `expiry_time` | Date | From Gemini TTL logic; fallback = now + 4 h |
| `pickup_location` | GeoJSON Point | Copied from `donor.location` at creation time |
| `co2_saved` | Number | `weight_kg x 2.5` kg CO2 eq., written at delivery |
| `created_at` | Date | Auto |

**Indexes:**
- `{ pickup_location: "2dsphere" }` (sparse) — powers nearby volunteer queries
- `{ donor_id: 1 }`, `{ status: 1 }`, `{ created_at: -1 }`

---

### 3.3 Delivery Collection

```
Collection: deliveries
```

| Field | Type | Constraints / Notes |
|-------|------|---------------------|
| `_id` | String (UUID) | Primary key |
| `donation_id` | String (ref Donation) | Required; indexed |
| `driver_id` | String (ref User) | VOLUNTEER; required; indexed |
| `ngo_id` | String (ref User) | NGO destination; required; indexed |
| `dropoff_otp` | String | 4-digit padded OTP (set when driver enters 50 m geofence) |
| `status` | String enum | `ACCEPTED` -> `EN_ROUTE_NGO` -> `COMPLETED` / `REVOKED_IDLE` |
| `route_polyline` | Mixed | Array of `[lat, lng]` pairs from Compute route solver |
| `claimed_at` | Date | `Date.now()` at creation |
| `picked_up_at` | Date | Set when QR scan succeeds |
| `delivered_at` | Date | Set at complete-dropoff |
| `driver_first_location` | GeoJSON Point | First GPS ping received (used for idle-revoke detection) |
| `driver_last_location` | GeoJSON Point | Most recent GPS ping |
| `driver_last_at` | Date | Timestamp of last ping |
| `created_at` | Date | Auto |
| `updated_at` | Date | Auto |

---

### 3.4 Article Collection

```
Collection: articles
```

| Field | Type | Constraints / Notes |
|-------|------|---------------------|
| `_id` | String (UUID) | Primary key |
| `title` | String | Required |
| `slug` | String | Required, unique; auto-generated from title |
| `excerpt` | String | Short preview text |
| `body` | String | Full article markdown/HTML; default `""` |
| `category` | String | Default `"News"` |
| `published` | Boolean | Default `false` |
| `published_at` | Date | Set when `published` flips to true |
| `created_at` / `updated_at` | Date | Auto |

---

### 3.5 Entity-Relationship Diagram

```
+-------------+       1      N +--------------+
|    User     |--------------->|   Donation   |
|  (DONOR)    |  donor_id      |              |
+-------------+                +------+-------+
                                      | donation_id
                                    1 |
                                      | N
                               +------v-------+
+-------------+  driver_id     |   Delivery   |  ngo_id    +-------------+
|    User     |<---------------|              |------------>|    User     |
| (VOLUNTEER) |                +--------------+            |   (NGO)     |
+-------------+                                            +-------------+

+-----------+
|  Article  |  (standalone, managed by ADMIN only)
+-----------+
```

---

## 4. Backend API — Full Endpoint Reference

Base URL: `http://localhost:3001`
Protected routes require: `Authorization: Bearer <JWT>`

### 4.1 Health

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/health` | None | `{ ok: true, service: "resqaahar-gateway" }` |
| GET | `/health/db` | None | Pings MongoDB. Returns `{ ok, mongo }` |

---

### 4.2 Auth Routes (`/api`)

#### `POST /api/register`
Register a new user.

**Body:** `{ "email", "password", "name", "role": "DONOR|VOLUNTEER|NGO" }`
**Response 201:** `{ "token": "<JWT>", "user": { id, role, name, email, kyc_status, points } }`
- NGOs start with `kyc_status = PENDING`
- DONOR/VOLUNTEER start with `kyc_status = APPROVED`

**Errors:** 400, 409 (email exists), 500

---

#### `POST /api/login`
**Body:** `{ "email", "password" }`
**Response 200:** `{ "token": "<JWT>", "user": { ...all public fields } }`

**JWT Payload:** `{ sub: userId, role, kyc_status, iat, exp }` — expires **7 days**.

---

#### `GET /api/me` [JWT required]
Returns full authenticated user profile including `lng`, `lat`, capacity and KYC fields.

---

### 4.3 User & Profile Routes (`/api`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| PATCH | `/api/me/location` | Any | Set user's GeoJSON location. Body: `{ lat, lng }` |
| PATCH | `/api/me/capacity` | NGO | Toggle circuit breaker. Body: `{ capacity_status: bool }` |
| PATCH | `/api/me/inventory-reset` | NGO | Reset `current_inventory_kg` to 0 |
| GET | `/api/ngos/nearby` | VOLUNTEER | Approved NGOs within 25 km, sorted by distance |

---

### 4.4 KYC Routes (`/api`)

#### `POST /api/kyc/document` [JWT, NGO only]
Upload registration document (multipart, field `document`, max 15 MB, image/* or .pdf).
Sets `kyc_status = PENDING`.
**Response:** `{ ok, kyc_doc_url, kyc_status }`

---

### 4.5 Donation Routes (`/api`)

#### `POST /api/donations` [JWT, DONOR only]
Log surplus food — the core endpoint.

**Content-Type:** `multipart/form-data`, field: `image` (max 20 MB)

**Internal pipeline:**
1. Multer saves image to `uploads/`
2. Calls `Compute POST /analyze-food-image` (EXIF -> Gemini -> weather TTL)
3. Creates `Donation` with `status = PENDING`
4. Fires `notifyVolunteers()` — Socket.io `new_pickup` to volunteers within 3 km
5. Returns donation document + `pickup_qr_raw`

**Response 201:**
```json
{ "donation": { id, status, ai_payload, requires_refrigeration, expiry_time, ... }, "pickup_qr_raw": "<token>" }
```

---

#### `GET /api/donations/nearby` [JWT, VOLUNTEER]
PENDING donations within **3 km** of volunteer (sorted by distance).
**Response:** `[{ id, ai_payload, expiry_time, status, created_at, donor_name, distance_m }]`

---

#### `GET /api/donations/mine` [JWT, DONOR]
Last 50 donations with enriched delivery info (driver name, NGO name, timestamps).

---

#### `POST /api/donations/:id/claim` [JWT, VOLUNTEER]
Volunteer claims a donation for a specific NGO.

**Body:** `{ "ngo_id": "<ngo_user_id>" }`

**Validations:**
- Volunteer must not have active `EN_ROUTE_NGO` delivery (one-at-a-time rule)
- NGO must be APPROVED and `capacity_status = true`
- Donation must be PENDING (atomic CAS prevents double-claims)

**Side effects:**
- `Donation.status` -> `CLAIMED`
- Creates `Delivery` with `status = ACCEPTED`

---

#### `POST /api/donations/:id/confirm-pickup` [JWT, VOLUNTEER]
Volunteer scans donor's QR code to verify physical handoff.

**Body:** `{ "qr_raw": "<token-from-qr-scan>" }`

**Side effects:**
- Calls Compute `/compute-route` to generate route polyline
- `Delivery.status` -> `EN_ROUTE_NGO`, saves `picked_up_at` and `route_polyline`
- `Donation.status` -> `IN_TRANSIT`
- Emits `pickup_en_route` to NGO's Socket.io room

**Response:** `{ ok: true, route_polyline: [[lat,lng], ...] }`

---

#### `POST /api/donations/:id/cancel` [JWT, DONOR]
Cancel a donation.

**Side effects:**
- If delivery was ACCEPTED/EN_ROUTE: revoked, donor gets **-15 points**
- `Donation.status` -> `CANCELLED`
- Emits `donation_cancelled` to driver

---

### 4.6 Delivery Routes (`/api`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/deliveries/active-driver` | VOLUNTEER | All active deliveries for driver |
| POST | `/api/deliveries/plan-batch-route` | VOLUNTEER | Multi-stop route for same-NGO deliveries. Body: `{ delivery_ids: [] }` |
| GET | `/api/deliveries/inbound-ngo` | NGO (APPROVED) | Active inbound deliveries to this NGO |
| POST | `/api/deliveries/:id/ping` | VOLUNTEER | Update GPS position. Body: `{ lat, lng }` |
| POST | `/api/deliveries/:id/request-dropoff-otp` | VOLUNTEER | Generate OTP when within 50m of NGO |
| POST | `/api/deliveries/:id/complete-dropoff` | VOLUNTEER | Final handshake with OTP + geofence |

#### `POST /api/deliveries/:id/complete-dropoff`
**Body:** `{ lat, lng, otp: "1234" }`

**Validations:** OTP match + within 50 m of NGO

**Atomic side effects:**
- `Delivery.status` -> `COMPLETED`, `delivered_at` set
- `Donation.status` -> `DELIVERED`, `co2_saved = weight_kg x 2.5`
- `Donor.points += 10`
- `Driver.points += 20`
- `NGO.current_inventory_kg += weight_kg`
- Emits `donation_delivered` to donor room

---

### 4.7 Admin Routes (`/api/admin`) [JWT, ADMIN only]

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/admin/kyc/pending` | NGOs with pending KYC |
| POST | `/api/admin/kyc/:userId` | Approve/reject NGO. Body: `{ action: "approve"|"reject" }` |
| GET | `/api/admin/stats` | `{ total_donors, total_volunteers, total_ngos, completed_donations }` |
| GET | `/api/admin/articles` | All articles (incl. unpublished) |
| POST | `/api/admin/articles` | Create article |
| PATCH | `/api/admin/articles/:id` | Update article |
| DELETE | `/api/admin/articles/:id` | Delete article |

---

### 4.8 Donors Analytics (`/api`)

#### `GET /api/donors/analytics` [JWT, DONOR]
**Response:**
```json
{
  "total_food_kg_rescued": 42.5,
  "total_co2_saved_kg": 106.25,
  "last_6_months": [{ "month": "Nov 2025", "foodKg": 12.0 }, ...]
}
```

---

### 4.9 Public Site Routes (`/api`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/stats/public` | None | Home page KPIs: `{ meals_rescued, active_volunteers, partner_ngos, co2_saved_kg }` |
| GET | `/api/articles` | None | Up to 24 published articles |

---

## 5. WebSocket Events (Socket.io)

**Server:** Port 3001 | **Auth:** JWT in `socket.handshake.auth.token`
**Room pattern:** Each user auto-joins `user:<userId>` on connection.

### Connection Middleware
- Verifies JWT; rejects unverified NGOs

### Server-Emitted Events

| Event | Recipient Room | Payload | Triggered By |
|-------|---------------|---------|--------------|
| `connected` | caller | `{ userId }` | Successful connection |
| `new_pickup` | volunteers within 3 km | `{ donationId, donorId }` | New donation created |
| `pickup_en_route` | NGO room | `{ donationId }` | QR scan confirms pickup |
| `dropoff_otp_ready` | NGO room | `{ deliveryId, donationId, otp }` | Driver enters 50 m geofence |
| `donation_delivered` | Donor room | `{ donationId }` | Successful drop-off |
| `donation_cancelled` | Driver room | `{ donationId }` | Donor cancels |
| `delivery_revoked_idle` | Driver room | `{ donationId }` | Cron: driver was idle |
| `donation_spoiled` | NGO room | `{ donationId }` | Cron: food expired in transit |

---

## 6. Background Jobs (Cron)

Both jobs run every **1 minute** via `node-cron`.

### 6.1 `spoilExpired(io)` — Food Expiry Monitor
- Finds `Donation` with `status = IN_TRANSIT` and `expiry_time < now`
- Atomically sets `status = SPOILED`
- Revokes associated `Delivery` -> `REVOKED_IDLE`
- Emits `donation_spoiled` to NGO room

### 6.2 `idleRevoke(io)` — Stalled Driver Detector
- Finds `Delivery` with `status = ACCEPTED` and `claimed_at < 15 minutes ago`
- Checks driver's movement progress toward pickup using Haversine:
  - No ping ever received -> revoke immediately
  - Driver hasn't moved closer by at least 20 m -> revoke
- On revoke:
  - `Delivery.status` -> `REVOKED_IDLE`
  - `Donation.status` -> `PENDING` (back to pool for re-claim)
  - `Driver.points -= 10`
  - Re-fires `notifyVolunteers()` to broadcast to nearby drivers
  - Emits `delivery_revoked_idle` to driver

---

## 7. Compute Service (FastAPI / Gemini AI)

**Entry:** `Compute/main.py` | **Runtime:** Python 3.11–3.14 | uvicorn

### Authentication Middleware
All non-health routes require: `Authorization: Bearer <INTERNAL_SERVICE_SECRET>`
Returns `503` if secret missing on Compute side, `403` if mismatch.

---

### 7.1 `POST /analyze-food-image`

Full pipeline:

```
Step 1: Read uploaded file bytes (max 20 MB)

Step 2: EXIF Liveness Check  (skipped if LENIENT_EXIF=1)
   - Reject: no EXIF data (gallery or edited image)
   - Reject: DateTimeOriginal missing from EXIF
   - Reject: photo taken more than 2 hours ago
   - Reject: Software tag contains: photoshop, gimp, canva, pixelmator, affinity

Step 3: Gemini Vision Analysis
   - Configure genai with GEMINI_API_KEY
   - Model: gemini-2.5-flash (configurable via GEMINI_MODEL)
   - Send: [GEMINI_PROMPT, image_bytes]
   - Parse JSON response (strip markdown fences)
   - Normalize to { items, requires_refrigeration, weight_kg }

Step 4: Expiry TTL Computation
   - Non-refrigerated: expiry = now + 12 hours
   - Refrigerated:
     - Fetch Amritsar temp from OpenWeather API
     - temp > 35 deg C  ->  expiry = now + 45 minutes
     - temp <= 35 deg C ->  expiry = now + 4 hours

Step 5: Return { items, requires_refrigeration, weight_kg, expiry_time (ISO8601) }
```

**Gemini Prompt:**
> "You are an AI for a food rescue app in India. Analyze this food image. You must return ONLY a valid JSON object matching this schema: `{"items": [{"name": "string", "qty": "number or descriptive string"}], "requires_refrigeration": boolean}`. Do not include markdown formatting or backticks in the response."

**Weight normalization:** Sums numeric `qty` values if available. Clamps to `[0.5, 500]` kg. Defaults to `1.0 kg` if no numeric quantities.

---

### 7.2 `POST /compute-route`

Brute-force TSP solver for short multi-stop routes.

**Body:**
```json
{
  "start": { "lat": 31.63, "lng": 74.87 },
  "stops": [{ "lat": ..., "lng": ... }],
  "end": { "lat": 31.61, "lng": 74.85 }
}
```

**Algorithm:**
- Converts to flat Cartesian approximation (1° lat ≈ 111,000 m, 1° lng ≈ 82,000 m)
- Fixes `start` as index 0, `end` as last
- Enumerates all permutations of intermediate stops
- Returns permutation with minimum total path distance

**Response:** `{ "legs": [0, 2, 1, 3], "polyline": [[lat, lng], ...] }`

---

## 8. Frontend Architecture

**Framework:** React 18 + TypeScript + Vite | **Styling:** Tailwind CSS v3 + shadcn/ui

### Key Libraries

| Library | Purpose |
|---------|---------|
| `@tanstack/react-query` v5 | Server state caching + polling |
| `react-router-dom` v6 | Client-side routing |
| `socket.io-client` v4 | Real-time event listener |
| `react-leaflet` + `leaflet` | Interactive route map |
| `react-qr-code` | QR code generation (donor's pickup QR) |
| `@yudiel/react-qr-scanner` | Device camera QR scanning (volunteer) |
| `recharts` | Analytics bar chart + pie chart |
| `react-hook-form` + `zod` | Form validation |
| `shadcn/ui` (Radix UI) | Accessible component primitives |

### Route Structure

```
/ (Index.tsx)                  -- Public landing page
/login (Login.tsx)             -- Login + Register tab forms
/dashboard/* (Dashboard.tsx)   -- Protected by ProtectedRoute
  └── index (default)          -- Role-dispatched dashboard
  └── /dashboard/donor         -- Admin-only view: DonorDashboard
  └── /dashboard/volunteer     -- Admin-only view: VolunteerHub
  └── /dashboard/ngo           -- Admin-only view: NGODashboard
* (NotFound.tsx)               -- 404
```

### AuthContext

```typescript
interface AppUser {
  id, name, email,
  role: "donor" | "volunteer" | "ngo" | "admin",
  kyc_status?, kyc_doc_url?,
  points?, capacity_status?,
  max_capacity_kg?, current_inventory_kg?
}
```

- JWT stored in `localStorage`
- On app load: attempts session restore via `GET /api/me`
- Fires `resqaahar:session-expired` custom DOM event on 401
- On logout: clear token + `disconnectSocket()`

---

## 9. Component Tree

```
App.tsx
+-- QueryClientProvider
+-- AuthProvider (AuthContext)
    +-- TooltipProvider
        +-- Toaster, Sonner
        +-- BrowserRouter
            +-- Routes
                +-- / --> Index.tsx (landing page)
                |   +-- HeroSection.tsx
                |   +-- KPICards.tsx         (polls /api/stats/public)
                |   +-- HowItWorks.tsx
                |   +-- Articles.tsx         (polls /api/articles)
                |
                +-- /login --> Login.tsx
                |   +-- Login tab (email/password form)
                |   +-- Register tab (name/email/password/role form)
                |
                +-- /dashboard/* --> ProtectedRoute --> Dashboard.tsx
                    +-- AppLayout.tsx
                        +-- AppSidebar.tsx   (role-aware nav)
                        +-- [role-dispatched]
                            |
                            +-- DONOR --> DonorDashboard.tsx
                            |   +-- GamificationHeader (rank, badge, progress bar)
                            |   +-- "Log Surplus Food" card
                            |   |   +-- <input type="file" accept="image/*" capture="environment">
                            |   |   +-- QRCode component (shows pickup_qr_raw after listing)
                            |   +-- Stats grid (listings / food kg / CO2)
                            |   +-- 6-month BarChart (recharts)
                            |   +-- Live Tracking list (all donations with statuses)
                            |       +-- Cancel button (if not delivered/cancelled)
                            |
                            +-- VOLUNTEER --> VolunteerHub.tsx
                            |   +-- GamificationHeader
                            |   +-- Nearby pickups list (polls /api/donations/nearby)
                            |   +-- Nearby NGOs list (polls /api/ngos/nearby)
                            |   +-- "Claim" button per donation
                            |   +-- "Scan Donor QR" modal (camera QR scanner)
                            |   +-- RouteMap.tsx (Leaflet polyline display)
                            |   +-- GPS watchPosition + 50m geofence unlock logic
                            |   +-- "Complete Drop-off" button (disabled until geofenced)
                            |   +-- OTP input modal
                            |
                            +-- NGO --> NGODashboard.tsx
                            |   +-- KYC firewall (doc upload if not APPROVED)
                            |   +-- Capacity toggle Switch (circuit breaker)
                            |   +-- PieChart (current_inventory / max_capacity)
                            |   +-- "Mark Inventory Distributed" button
                            |   +-- Inbound drivers card (OTP flash on socket event)
                            |   +-- Inbound deliveries table (driver / status / OTP)
                            |
                            +-- ADMIN --> AdminDashboard.tsx
                                +-- Platform stats cards
                                +-- KYC pending queue (approve / reject buttons)
                                +-- AdminArticlesSection.tsx (create/edit/delete articles)
```

---

## 10. Gamification System

### Points Events

| Event | Role | Delta |
|-------|------|-------|
| Delivery completed | Donor | **+10** |
| Delivery completed | Volunteer | **+20** |
| Cancel donation (driver already assigned) | Donor | **-15** |
| Idle revoke (driver didn't approach pickup) | Volunteer | **-10** |

Points floor: **0** (never go negative). Enforced by `$max: [0, $add: [...]]` MongoDB update.

### Donor Ranks

| Points Range | Badge | Rank Name | Next Target |
|-------------|-------|-----------|-------------|
| 0 – 100 | Bronze | **Annadata** | 101 pts |
| 101 – 499 | Silver | **Maha-Annadata** | 500 pts |
| 500+ | Gold | **Sustenance Partner** | Max |

### Volunteer Ranks

| Points Range | Badge | Rank Name |
|-------------|-------|-----------|
| 0 – 100 | Bronze | **Community Rider** |
| 101 – 499 | Silver | **ResQaahar Vanguard** |
| 500+ | Gold | **Golden Courier** |

---

## 11. Data-Flow / Sequence Diagrams

### A. User Registration & Login Flow

```
Frontend          Backend           MongoDB
    |                |                  |
    |--POST /api/register ------------->|
    |                |-- hash password  |
    |                |-- User.create -->|
    |                |<--- user doc ----|
    |                |-- signToken()    |
    |<-- { token, user } ---------------|
    |                |                  |
    |  [store JWT in localStorage]      |
    |--GET /api/me ---------------------->
    |                |-- User.findById -->
    |<-- { full profile } -------------|
```

---

### B. Donor Food Listing (Full AI Pipeline)

```
Donor Browser         Backend            Compute (FastAPI)        MongoDB
     |                   |                      |                     |
     |--POST /api/donations -- multipart ------>|                     |
     |                   |--POST /analyze-food-image ---------------->|
     |                   |   Bearer INTERNAL_SECRET                   |
     |                   |                      |-- EXIF check        |
     |                   |                      |-- Gemini Vision API |
     |                   |                      |-- OpenWeather API   |
     |                   |                      |   (if refrigerated) |
     |                   |<-- { items, wt, exp, refrig } -------------|
     |                   |-- randomQrToken() + SHA-256 hash           |
     |                   |-- Donation.create() ---------------------->|
     |                   |-- notifyVolunteers() -> Socket.io          |
     |<-- { donation, pickup_qr_raw } ---------|                     |
     |                   |                      |                     |
     |  [render QR code on screen]              |                     |
```

---

### C. Volunteer Pickup Handshake

```
Volunteer Browser     Backend            Compute              MongoDB
     |                   |                  |                    |
     |--GET /api/donations/nearby ---------->|                    |
     |                   |-- $geoNear agg -->|                    |
     |<-- [nearby PENDING donations] --------|                    |
     |                   |                  |                    |
     |--GET /api/ngos/nearby --------------->|                    |
     |<-- [nearby APPROVED NGOs] ------------|                    |
     |                   |                  |                    |
     |--POST /api/donations/:id/claim ------>|                    |
     |   { ngo_id }       |-- CAS update --->|                    |
     |                   |-- Delivery.create ~~~~~~~~~~~~~~~~~~~>|
     |<-- { delivery, donation } ------------|                    |
     |                   |                  |                    |
     |  [drive to donor; scan QR code]       |                    |
     |                   |                  |                    |
     |--POST /api/donations/:id/confirm-pickup ~~~~~~~~~~~~~~~~~~>
     |   { qr_raw }       |-- SHA-256 verify |                    |
     |                   |--POST /compute-route ~~~~~~~~~~~~~~-->|
     |                   |<-- { polyline } --|                    |
     |                   |-- delivery -> EN_ROUTE_NGO            >|
     |                   |-- donation -> IN_TRANSIT              >|
     |                   |-- emit pickup_en_route -> NGO room     |
     |<-- { ok, route_polyline }-------------|                    |
     |                   |                  |                    |
     |  [display map; GPS watchPosition starts]                   |
     |--POST /api/deliveries/:id/ping (every ~30s) ------------->|
```

---

### D. NGO OTP Drop-off Flow

```
Volunteer Browser     Backend              NGO Browser
     |                   |                      |
     |                   |<-- Socket.io connected (user:ngo_id room)
     |                   |                      |
     |  [enters 50m of NGO]                     |
     |--POST /api/deliveries/:id/request-dropoff-otp ----------->|
     |   { lat, lng }     |-- Haversine check    |
     |                   |-- generate OTP (4 digits)             |
     |                   |-- save dropoff_otp   |
     |                   |-- emit dropoff_otp_ready ------------>|
     |                   |   { deliveryId, otp } |
     |<-- { ok } --------|                      |
     |                   |    [NGO screen flashes OTP prominently]
     |                   |    [NGO verbally tells driver the OTP]
     |                   |                      |
     |--POST /api/deliveries/:id/complete-dropoff ------------->|
     |   { lat, lng, otp: "1234" }              |
     |                   |-- Haversine: still in 50m?            |
     |                   |-- OTP match?         |
     |                   |-- Delivery -> COMPLETED               |
     |                   |-- Donation -> DELIVERED               |
     |                   |-- donor.points += 10 |
     |                   |-- driver.points += 20|
     |                   |-- ngo.current_inventory_kg += weight  |
     |                   |-- emit donation_delivered -> donor     |
     |<-- { ok } --------|                      |
```

---

### E. Admin KYC Approval Flow

```
NGO Browser         Backend          Admin Browser
     |                 |                   |
     |--POST /api/kyc/document ----------->|
     |   (multipart: document file)        |
     |                 |-- save to uploads/|
     |                 |-- kyc_status=PENDING
     |<-- { ok, kyc_doc_url } ------------|
     |                 |                   |
     |                 |<--GET /api/admin/kyc/pending
     |                 |------ responds -->|
     |                 |                   | [admin sees queue + doc link]
     |                 |<--POST /api/admin/kyc/:userId
     |                 |    { action: "approve" }
     |                 |-- User.kyc_status = APPROVED
     |                 |-- responds { ok } ->
     |                 |                   |
     |  [NGO refreshes or re-logs in]      |
     |--GET /api/me -->|                   |
     |<-- kyc_status = APPROVED           |
     |  [Full dashboard unlocked]          |
```

---

## 12. Geofencing & Routing Logic

### 12.1 Haversine Distance Formula

Used in `Backend/src/utils/geo.js`:

```
EARTH_RADIUS = 6,378,100 m

distance = R x 2 x atan2( sqrt(a), sqrt(1-a) )
  where a = sin^2(delta_lat/2) + cos(lat1) x cos(lat2) x sin^2(delta_lng/2)
```

### 12.2 Geofences in Use

| Context | Radius | Enforcement Layer |
|---------|--------|-------------------|
| Volunteer pickup radar | 3,000 m | MongoDB `$geoNear` aggregate |
| NGO detection for volunteers | 25,000 m | MongoDB `$geoNear` aggregate |
| OTP request (driver at NGO) | **50 m** | Server-side Haversine |
| Complete drop-off lock | **50 m** | Server-side Haversine + client `navigator.geolocation.watchPosition` |

### 12.3 QR Token Design

```
Raw token  = crypto.randomBytes(32).toString("hex")  [64 hex chars]
QR Hash    = SHA-256(rawToken).toString("hex")        [64 hex chars]

Stored in DB:  pickup_qr_hash  (hash only — raw token never persisted)
Shown to user: pickup_qr_raw   (raw token, encoded inside QR code graphic)
Verified on server: SHA-256(qr_raw submitted) === pickup_qr_hash
```

---

## 13. Security Design

| Layer | Mechanism |
|-------|-----------|
| Authentication | JWT Bearer tokens, 7-day expiry, HS256 |
| Password storage | bcrypt, 10 salt rounds |
| Role enforcement | `requireRole(role)` middleware on every protected route |
| NGO gating | `isVerifiedNGO` middleware checks `kyc_status === "APPROVED"` |
| Inter-service auth | `INTERNAL_SERVICE_SECRET` Bearer token on all Compute requests |
| QR integrity | SHA-256 hash — raw token never stored; spoofing requires hash preimage |
| Liveness proof | EXIF check: photo must be less than 2 hrs old, no editing software |
| Geofence enforcement | OTP issuance and drop-off completion verified server-side |
| Double-claim prevention | Atomic MongoDB `findOneAndUpdate` with `{ status: "PENDING" }` filter |
| Driver concurrency limit | One active `EN_ROUTE_NGO` delivery per driver at a time |
| CORS | Restricted to `CLIENT_ORIGIN` env var |
| File uploads | Multer enforces 15–20 MB size limits |
| Socket.io auth | JWT verified in middleware; per-user rooms prevent eavesdropping |

---

## 14. Tech-Stack Summary

### Backend (`Backend/`)

| Package | Version | Role |
|---------|---------|------|
| express | ^4.21 | HTTP server |
| mongoose | ^8.9 | MongoDB ODM |
| socket.io | ^4.8 | WebSocket server |
| jsonwebtoken | ^9.0 | JWT sign/verify |
| bcryptjs | ^2.4 | Password hashing |
| multer | ^1.4 | File upload handling |
| node-cron | ^3.0 | Scheduled background jobs |
| axios | ^1.7 | HTTP client to Compute |
| form-data | ^4.0 | Forward multipart file to Compute |
| dotenv | ^16.4 | Environment variable loading |

### Compute (`Compute/`)

| Package | Role |
|---------|------|
| fastapi | ASGI web framework |
| uvicorn | ASGI server |
| google-generativeai | Gemini API client |
| Pillow | EXIF extraction from images |
| requests | OpenWeather API HTTP calls |
| python-dotenv | `.env` file loading |

### Frontend (`Frontend/`)

| Package | Version | Role |
|---------|---------|------|
| react | ^18.3 | UI framework |
| vite | ^5.4 | Build tool and dev server |
| tailwindcss | ^3.4 | Utility-first CSS |
| @tanstack/react-query | ^5.83 | Server state management |
| react-router-dom | ^6.30 | Client-side routing |
| socket.io-client | ^4.8 | Real-time event listener |
| react-leaflet / leaflet | ^4.2 / ^1.9 | Interactive maps |
| react-qr-code | ^2.0 | QR code generation |
| @yudiel/react-qr-scanner | ^2.0 | Device camera QR scanning |
| recharts | ^2.15 | Bar chart, pie chart |
| shadcn/ui (Radix UI primitives) | Latest | Accessible UI components |
| react-hook-form + zod | Latest | Form handling and validation |
| lucide-react | ^0.462 | Icon library |

---

## 15. Quick-Start Checklist

### Step 1 — Database
```powershell
cd Backend
cp .env.example .env        # fill all variables
npm install
npm run migrate             # creates 2dsphere indexes
npm run seed                # creates admin user
npm run seed:demo           # optional: demo users (password: demo123)
```

### Step 2 — Compute Service
```powershell
cd Compute
cp .env.example .env        # fill GEMINI_API_KEY, OPENWEATHER_API_KEY, INTERNAL_SERVICE_SECRET
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```
Verify: `GET http://127.0.0.1:8000/health` -> `{ "ok": true }`

### Step 3 — Backend
```powershell
cd Backend
npm run dev
```
Verify: `GET http://localhost:3001/health` and `GET http://localhost:3001/health/db`

### Step 4 — Frontend
```powershell
cd Frontend
npm install
npm run dev
```
Open: `http://localhost:8080`

### Demo Credentials (after `npm run seed:demo`)

| Role | Email | Password |
|------|-------|---------|
| Donor | `donor1@demo.resqaahar.local` | `demo123` |
| Volunteer | `volunteer1@demo.resqaahar.local` | `demo123` |
| NGO | `ngo1@demo.resqaahar.local` | `demo123` |
| Admin | value of `ADMIN_EMAIL` in `.env` | value of `ADMIN_PASSWORD` |

### Desktop Testing Tips

- Set `LENIENT_EXIF=1` in `Compute/.env` to skip live-camera EXIF requirement
- Allow **Location** permission in browser for donor/volunteer GPS features
- NGO must be KYC-approved before appearing in volunteer's NGO radar
- `OPENWEATHER_API_KEY` only used when Gemini classifies food as requiring refrigeration
- Use `npm run seed:demo` to get pre-seeded Amritsar-area coordinates for all geo features

---

_Last updated: April 2026 — Generated by full codebase analysis of ResQaahar._
