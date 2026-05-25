# ResQaahar — Demo Seed Credentials & Simulation Guide

> **Seed script:** `npm run seed:full` (`Backend/src/db/seed-full.js`)
> **Safe to re-run:** clears previous demo rows (by email) and re-creates them fresh.
> **Universal demo password:** `Demo@123`

---

## How to Run

```powershell
cd Backend
npm run migrate       # sync indexes (run once on fresh DB)
npm run seed          # create admin account from .env values
npm run seed:full     # load all demo data (all roles, all statuses)
```

> `seed:full` is idempotent — re-running wipes the previous demo rows first.

---

## Admin Account

| Field | Value |
|-------|-------|
| Email | value of `ADMIN_EMAIL` in `Backend/.env` |
| Password | value of `ADMIN_PASSWORD` in `Backend/.env` |
| Role | ADMIN |
| Created by | `npm run seed` |

---

## Super Admin

| Field | Value |
|-------|-------|
| Email | `superadmin@resqaahar.local` |
| Password | `Demo@123` |
| Role | SUPER_ADMIN |
| Features | Platform config panel (radii, points, grace period, maintenance mode, welcome banner) |

---

## NGO Accounts

| Name | Email | KYC | Capacity | Shortage Mode | Trust Score |
|------|-------|-----|----------|---------------|-------------|
| Hope Shelter | `hope.shelter@demo.local` | APPROVED | 85 / 300 kg (28%) | OFF | 4.8 |
| Guru Nanak Sewa Ghar | `guru.nanak.sewa@demo.local` | APPROVED | 440 / 500 kg (88%) | **ON** | 4.6 |
| New Hope Society | `new.ngo@demo.local` | **PENDING** | 0 / 200 kg | OFF | — |

**NGO Locations (Amritsar):**

| NGO | Lat | Lng | Area |
|-----|-----|-----|------|
| Hope Shelter | 31.6340 | 74.8723 | Hall Bazaar / Golden Temple area |
| Guru Nanak Sewa | 31.6280 | 74.8800 | Near Golden Temple |
| New Hope Society | 31.6420 | 74.8650 | Lawrence Road |

**NGO Dashboard features to demo:**
- Capacity gauge (pie chart, color-shifts green → amber at 70% → red at 90%)
- Shortage Mode toggle (broadcasts `ngo_shortage` socket event)
- KYC firewall + rejection reason display (New Hope Society)
- Food Type Preferences editor (checklist dialog)
- Operating Hours editor (time inputs)
- Rate Volunteer prompt (within 2h of COMPLETED delivery)

---

## Donor Accounts

| Name | Email | Points | Rank | Donor Type | Verified |
|------|-------|--------|------|-----------|---------|
| Arjun Bakery & Sweets | `arjun.bakery@demo.local` | 520 | Gold — Sustenance Partner | BAKERY | Yes |
| Golden Sweets & Hotel | `golden.sweets@demo.local` | 180 | Silver — Maha-Annadata | RESTAURANT | No |
| Priya Sharma (Home) | `priya.home@demo.local` | 30 | Bronze — Annadata | HOUSEHOLD | No |

**Badges seeded:**
- Arjun Bakery: First Rescue, Century Club, 7-Day Streak (streak: 12 days)
- Golden Sweets: First Rescue (streak: 3 days)
- Priya Home: none (streak: 0)

**Donor Dashboard features to demo:**
- Gamification header (rank badge + next-rank progress bar)
- Grace period countdown (green "Grace: M:SS" on fresh donations)
- Download Impact Certificate PDF (after first delivery)
- 4-tile impact stats row (donations, meals, CO₂, points)
- Active donations section with QR display
- Paginated + searchable donation history (10/page)

---

## Volunteer Accounts

| Name | Email | Points | Reputation | Vehicle | Status |
|------|-------|--------|-----------|---------|--------|
| Ravi Singh | `ravi.rider@demo.local` | 540 | 4.7 / 5 | BIKE | ONLINE |
| Simran Kaur | `simran.driver@demo.local` | 220 | 4.2 / 5 | CAR | BUSY |
| Jaspreet Dhillon | `jaspreet.van@demo.local` | 60 | 3.8 / 5 | VAN | OFFLINE |

**Volunteer Hub features to demo:**
- Availability toggle (ONLINE / BUSY / OFFLINE buttons + colored chip)
- Reputation score (star display in header)
- Nearby donations feed with expiry color-coding:
  - Green: > 4 hours remaining
  - Amber: 1–4 hours remaining
  - Red: < 1 hour remaining
- Nearby NGOs panel (food prefs chips, shortage alert banner)
- Active delivery card with QR scan + OTP complete flow + route map

---

## Seeded Donations

### PENDING ×3 — Claimable by volunteers

| Donor | Food | Weight | Refrigerated | Expiry Color |
|-------|------|--------|-------------|-------------|
| Arjun Bakery | Mixed bread trays | 12 kg | No | Green (+6h) |
| Golden Sweets | Vegetable biryani | 8 kg | No | Amber (+2h) |
| Priya Home | Leftover dal makhani | 3 kg | Yes | Red (+30 min) |

### CLAIMED ×1 — Driver assigned, pickup pending

| Donor | Food | Weight | Driver | NGO |
|-------|------|--------|--------|-----|
| Arjun Bakery | Catering surplus boxes | 20 kg | Ravi Singh | Hope Shelter |

### IN_TRANSIT ×2 — En route with live OTP

| Donor | Food | Weight | Driver | NGO | OTP |
|-------|------|--------|--------|-----|-----|
| Arjun Bakery | Assorted pastries | 15 kg | Ravi Singh | Hope Shelter | **4242** |
| Golden Sweets | Wedding surplus (paneer) | 35 kg | Simran Kaur | Guru Nanak Sewa | **7777** |

### DELIVERED ×3 — Historical

| Donor | Food | Weight | CO₂ Saved | Days Ago |
|-------|------|--------|-----------|----------|
| Arjun Bakery | Samosas and pakoras | 10 kg | 25 kg | 3 days |
| Golden Sweets | Event leftover thali | 18 kg | 45 kg | 7 days |
| Arjun Bakery | Bread loaves (end of day) | 8 kg | 20 kg | 14 days |

### SPOILED ×1 / CANCELLED ×1

| Status | Donor | Food | Reason |
|--------|-------|------|--------|
| SPOILED | Golden Sweets | Milk-based sweets | Expired in transit (5 kg, refrigerated) |
| CANCELLED | Priya Home | Home-cooked khichdi | Donor cancelled |

---

## Seeded Deliveries

| Status | Driver | Donation | NGO | OTP | Notes |
|--------|--------|----------|-----|-----|-------|
| ACCEPTED | Ravi Singh | Catering surplus boxes | Hope Shelter | — | Claimed 5 min ago |
| EN_ROUTE_NGO | Ravi Singh | Assorted pastries | Hope Shelter | **4242** | Picked up 25 min ago |
| EN_ROUTE_NGO | Simran Kaur | Wedding surplus | Guru Nanak Sewa | **7777** | Picked up 45 min ago |
| COMPLETED | Ravi Singh | Samosas | Hope Shelter | 8899 | 3 days ago |
| COMPLETED | Simran Kaur | Event thali | Guru Nanak Sewa | 1234 | 7 days ago |
| REVOKED_IDLE | Jaspreet Dhillon | Bread loaves | Hope Shelter | — | Driver never moved |

---

## Seeded Ratings

| Delivery | Volunteer | NGO | Punctuality | Condition | Behaviour | Avg |
|----------|-----------|-----|-------------|-----------|-----------|-----|
| Samosas (3d ago) | Ravi Singh | Hope Shelter | 5 | 5 | 5 | 5.0 |
| Event thali (7d ago) | Simran Kaur | Guru Nanak Sewa | 4 | 4 | 5 | 4.33 |

---

## Seeded Notifications

| User | Type | Message |
|------|------|---------|
| Arjun Bakery | DONATION_CLAIMED | Ravi Singh claimed your donation of Mixed bread trays. |
| Arjun Bakery | DONATION_EN_ROUTE | Your donation is en route to Hope Shelter. |
| Ravi Singh | RATING_RECEIVED | You received a 5/5 rating from Hope Shelter. Keep it up! |
| Hope Shelter | DRIVER_NEARBY | Ravi Singh is on the way with 15kg of food. |
| Guru Nanak Sewa | SHORTAGE_ALERT | You are in shortage mode. Donors and volunteers have been notified. |
| Simran Kaur | IDLE_WARNING | You have 5 minutes to reach the pickup before your delivery is revoked. |

---

## Seeded Articles (5 published, 1 draft)

| Title | Category | Published |
|-------|----------|-----------|
| How ResQaahar is Changing Amritsar's Food Landscape | Impact | Yes |
| Meet Ravi — Amritsar's Top-Ranked Volunteer | Community | Yes |
| NGO Spotlight: Hope Shelter's Journey | Spotlight | Yes |
| Understanding CO2 Savings in Food Rescue | Education | Yes |
| Coming Soon: Recurring Donations for Verified Donors | News | No (draft) |

---

## Seeded Community Notices

| Type | Title | Author | Pinned |
|------|-------|--------|--------|
| GENERAL | Welcome to the ResQaahar Community Board! | Admin | Yes |
| URGENT | Urgent: Hope Shelter needs cooked meals this weekend | Hope Shelter (NGO) | No |
| EVENT | Food Rescue Drive — 26 Jan at Golden Temple area | Admin | No |
| GENERAL | Platform update: Carbon Credit Certificates now available | Admin | No |

---

## Seeded Platform Config (SUPER_ADMIN visible)

| Setting | Value |
|---------|-------|
| Welcome Banner | "Rescuing Food. Nourishing Lives — Amritsar." |
| Max Volunteer Radius | 25 km |
| Min Donation Weight | 0.5 kg |
| Points per Delivery (Volunteer) | 20 |
| Points per kg Donated | 5 |
| Cancellation Grace Period | 5 minutes |
| Maintenance Mode | OFF |
| Contact Email | hello@resqaahar.org |

---

## Gamification Reference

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
| Cancel with driver assigned (outside 5-min grace) | −15 |
| Idle revoke | −10 |
| Floor | 0 (never negative) |

---

## Demo Walkthroughs

### Flow 1 — Admin: Approve Pending NGO
1. Login as admin (`ADMIN_EMAIL` from env)
2. Dashboard → KYC Queue → "New Hope Society" (PENDING)
3. Click **Approve** → NGO now has full dashboard access
4. Login as `new.ngo@demo.local` to verify

### Flow 2 — Donor: Log Surplus + Grace Period Cancel
1. Login as `priya.home@demo.local` (30 pts, Bronze)
2. Log Surplus Food → upload a JPEG → AI analyzes → PENDING donation created
3. See green **"Grace: 4:XX"** countdown on the new donation
4. Cancel within 5 min → no points penalty (0 pts lost)
5. Cancel after 5 min → −15 pts penalty

### Flow 3 — Volunteer: Claim → Pickup → Deliver
1. Login as `jaspreet.van@demo.local` (OFFLINE)
2. Toggle to **ONLINE** in the header
3. Nearby feed shows 3 PENDING donations with expiry colors
4. Claim a donation → select Hope Shelter → delivery ACCEPTED
5. QR Scan at donor → delivery EN_ROUTE_NGO
6. Enter OTP at NGO → delivery COMPLETED → +20 pts

### Flow 4 — NGO: Shortage Mode + Rate Volunteer
1. Login as `hope.shelter@demo.local`
2. Toggle **Shortage Mode ON** → amber banner + socket broadcast
3. Check inbound deliveries — OTP **4242** visible for Ravi's delivery
4. After delivery completes (COMPLETED status) → Rate Volunteer dialog appears
5. Rate Ravi 1-5 on punctuality, condition, behaviour

### Flow 5 — Super Admin: Platform Config
1. Login as `superadmin@resqaahar.local`
2. Dashboard → Super Admin Config (bottom section)
3. Change `grace_period_minutes` from 5 to 10
4. Toggle **Maintenance Mode ON** → set a custom maintenance message
5. Save → config updated (singleton in DB)

### Flow 6 — Public Pages
- `/leaderboard` — toggle DONOR/VOLUNTEER × alltime/month/week
- `/community` — notice board with pinned welcome, urgent alert, event
- `/donor/DONOR_ID` — CSR profile page (link from leaderboard)
- Download Carbon Credit PDF as `arjun.bakery@demo.local` (3 completed deliveries)

---

## Quick API Test Commands

```bash
BASE=http://localhost:3001

# Login as super admin
curl -s -X POST $BASE/api/login \
  -H "Content-Type: application/json" \
  -d '{"email":"superadmin@resqaahar.local","password":"Demo@123"}' | jq .

# Login as Hope Shelter NGO
curl -s -X POST $BASE/api/login \
  -H "Content-Type: application/json" \
  -d '{"email":"hope.shelter@demo.local","password":"Demo@123"}' | jq .

# Login as Ravi (volunteer)
curl -s -X POST $BASE/api/login \
  -H "Content-Type: application/json" \
  -d '{"email":"ravi.rider@demo.local","password":"Demo@123"}' | jq .

# Public leaderboard (no auth)
curl -s "$BASE/api/leaderboard?role=DONOR&period=alltime" | jq .

# Public activity feed
curl -s $BASE/api/activity/recent | jq .

# Community notices (no auth)
curl -s "$BASE/api/community/notices?page=1&limit=5" | jq .

# Get my profile (replace TOKEN)
curl -s $BASE/api/me -H "Authorization: Bearer TOKEN" | jq .

# Volunteer: see nearby donations
curl -s $BASE/api/donations/nearby -H "Authorization: Bearer TOKEN" | jq .

# Admin: get platform stats
curl -s $BASE/api/admin/stats -H "Authorization: Bearer TOKEN" | jq .

# Super Admin: get platform config
curl -s $BASE/api/superadmin/config -H "Authorization: Bearer TOKEN" | jq .

# Download carbon credit cert (DONOR auth, saves to file)
curl -s $BASE/api/me/certificate \
  -H "Authorization: Bearer TOKEN" \
  --output certificate.pdf
```

---

*ResQaahar seed:full — Sprints 1–4 complete | Password for all demo accounts: `Demo@123`*
