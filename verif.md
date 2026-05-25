# QA AUDIT: ResQaahar Full-System Verification

Act as the Lead QA Engineer. I need you to perform a comprehensive code audit of the entire repository (Backend, Compute, and Frontend). Verify that every single feature from the Master Architecture PRD has been fully implemented in the code.

Please scan the codebase and provide a strict **[PASS]**, **[FAIL]**, or **[MISSING]** for each item below. If an item fails or is missing, explicitly state which file needs to be fixed.

### 1. Database & Concurrency
- [ ] **MongoDB GeoJSON:** Are `User.location` and `Donation.pickup_location` stored as GeoJSON Points with **2dsphere** indexes (see `npm run migrate`)?
- [ ] **Atomic claim:** Does the donation claim route use an atomic conditional update (e.g. `findOneAndUpdate` on `status: 'PENDING'`) so two drivers cannot claim the same donation?

### 2. The 6-Stage Zero-Trust Security Pipeline
- [ ] **Admin KYC:** Is the `isVerifiedNGO` middleware applied to all NGO-specific routes? Can unverified NGOs access the WebSocket radar? (They shouldn't).
- [ ] **Liveness (EXIF):** Does `Compute/main.py` check for the `DateTimeOriginal` EXIF tag and reject images older than 2 hours (unless `LENIENT_EXIF=1` is active)?
- [ ] **Weather TTL:** Does the FastAPI service actually ping the OpenWeather API when `requires_refrigeration: true`, and adjust the expiry to 45 mins if temp > 35°C?
- [ ] **QR Handshake:** Is a unique QR hash generated upon listing, and does the driver actually have to submit this hash to unlock the `EN_ROUTE_NGO` status?
- [ ] **Geofence Drop-off:** Does the backend strictly enforce a **50-meter** Haversine distance check between the driver and the NGO before generating/accepting the 4-digit OTP?
- [ ] **Idle Penalty:** Is there a working Cron Job (running every minute) that revokes a driver's claim if they haven't moved toward the bakery in 15 minutes, deducting 10 points?

### 3. Gamification & Analytics Math
- [ ] **Driver Points:** Are drivers correctly receiving `+20` for standard deliveries and penalised `-10` for idle revocation?
- [ ] **Donor Points:** Do donors receive `+10` for success, and `-15` if they cancel an `ACCEPTED` or `EN_ROUTE` delivery?
- [ ] **CO2 Calculation:** Is the math `Weight * 2.5` being calculated and stored upon completion?
- [ ] **Frontend Charts:** Does the Donor React Dashboard use Recharts to display the total CO2 saved and food rescued?

### 4. Real-Time & Routing
- [ ] **Tiered WebSockets:** Does `notifyPickups.js` (or equivalent) instantly ping 'Golden Courier' drivers (≥500 pts) while delaying the ping by 30 seconds for lower-tier drivers?
- [ ] **Multi-Stop OR-Tools:** Does the `/compute-route` endpoint accept multiple origin points and return a valid optimized polyline using a routing algorithm (OR-Tools/Brute force)?
- [ ] **Spoilage Cron:** Is there a cron job that checks if current time > `expiry_time` and updates IN_TRANSIT donations to `SPOILED`, emitting a socket event to the NGO?

### 5. Microservice & AI Integration
- [ ] **Internal Auth:** Are the FastAPI routes (`/analyze-food-image`, `/compute-route`) protected by an `INTERNAL_SERVICE_SECRET` that the Node.js backend must pass in the headers?
- [ ] **Gemini Integration:** Is the Google Gemini SDK fully implemented without any hardcoded mock JSON placeholders?

**Output Instructions:**
Do not write any new code yet. Only output the QA Checklist with your findings. Highlight any [FAIL] or [MISSING] items in bold red markdown so we can fix them in the final polish.