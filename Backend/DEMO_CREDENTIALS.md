# Demo seed — credentials & assignments

Run from `Backend/` after `npm run migrate` and `npm run seed`:

```bash
npm run seed:demo
```

**Password for every demo account:** `demo123`

After each run, MongoDB `_id` values are new UUIDs. The script writes them to **`demo-seed-output.json`** in the `Backend/` folder (gitignored). Use that file for exact IDs, or read the terminal summary.

---

## Accounts

| Role | Email | Display name | Phone | Points | Notes |
|------|--------|--------------|-------|--------|--------|
| NGO | `ngo1@demo.resqaahar.local` | Hope Shelter (Demo NGO) | +919876543210 | 50 | `kyc_status`: APPROVED; `capacity_status`: true; `max_capacity_kg`: 500; `current_inventory_kg`: 85 |
| Donor | `donor1@demo.resqaahar.local` | Sunrise Bakery (Demo) | +919811122233 | 120 | `kyc_status`: APPROVED |
| Volunteer | `volunteer1@demo.resqaahar.local` | Ravi (Demo Driver) | +919855566677 | 540 | Golden Courier tier (≥500 pts) for instant pickup notifications |

**Locations (GeoJSON Point, `[longitude, latitude]`, Amritsar area)**

| Account | lng | lat |
|---------|-----|-----|
| NGO | 74.8723 | 31.634 |
| Donor (pickup) | 74.8575 | 31.6412 |
| Volunteer | 74.864 | 31.637 |

---

## Donations (all owned by donor `donor1@demo.resqaahar.local`)

| Scenario | `status` | AI label | `weight_kg` | Pickup `qr_raw`¹ | Linked delivery |
|----------|-----------|----------|-------------|------------------|-----------------|
| Pending A | PENDING | Mixed bread trays | 12 | `demo-qr-pending-a` | — |
| Pending B | PENDING | Vegetable parcels | 8 | `demo-qr-pending-b` | — |
| Claimed (at bakery) | CLAIMED | Catering surplus | 15 | `demo-qr-claimed` | ACCEPTED, same volunteer → same NGO |
| In transit | IN_TRANSIT | Rice & dal pots | 20 | `demo-qr-transit` | EN_ROUTE_NGO |
| History | DELIVERED | Completed drop (history) | 10 | `demo-qr-delivered` | COMPLETED |

¹ Use `qr_raw` in `POST /donations/:id/confirm-pickup` (body: `{ "qr_raw": "…" }`). The API stores only the SHA-256 hash; these strings match the seeded hashes.

**Shared:** `image_url` → `/uploads/seed-demo-food.jpg` (file created by the seed if missing). Pending/claimed/in-transit rows share a ~6h `expiry_time` from seed time; the delivered row has a past expiry.

---

## Deliveries (all driver `volunteer1@…`, NGO `ngo1@…`)

| For donation scenario | Delivery `status` | `dropoff_otp` | Other fields |
|------------------------|-------------------|---------------|----------------|
| Claimed | ACCEPTED | — | `claimed_at` ~8 min before seed |
| In transit | EN_ROUTE_NGO | **4242** | `picked_up_at`, `route_polyline` (3-point demo path volunteer→donor→NGO), driver first/last GPS samples |
| History | COMPLETED | 8899 (historical) | `delivered_at` ~3 days before seed |

---

## Public articles (slug prefix `demo-`)

| Slug | Title | Category | Published |
|------|--------|----------|-----------|
| `demo-how-food-rescue-works` | Demo: How food rescue works | News | yes |
| `demo-impact-amritsar` | Demo: Impact in Amritsar | Impact | yes |

---

## Admin (not part of `seed:demo`)

Created/updated by `npm run seed` only — see `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `Backend/.env` (defaults in `.env.example`).

---

## Reset

Re-running `npm run seed:demo` deletes demo users (by email), their donations/deliveries, and `demo-*` articles, then recreates everything.
