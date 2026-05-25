# 🚀 RESQAAHAR: FRONTEND SECURITY & CAPACITY ENGINE SPRINT

Act as the Lead Frontend Architect. I am providing the final UI and Security requirements to complete the React frontend and synchronize it with our backend. 

Please read this entire plan carefully. Do not attempt to build everything at once. We will execute this sequentially, phase by phase. Please acknowledge you understand the goals, and ask me to approve starting Phase 1.

### PHASE 1: Dependency Setup
**Goal:** Install the necessary React hardware and mapping libraries.
* Install a QR generation library (e.g., `react-qr-code`).
* Install a modern QR scanning library (e.g., `@yudiel/react-qr-scanner` or `react-qr-reader`).
* Install mapping libraries: `react-leaflet`, `leaflet`, and their associated types if using TypeScript.
* Ensure standard Tailwind/shadcn components are ready for modals and toggles.

### PHASE 2: Donor View (Liveness & QR Display)
**Goal:** Secure the initial food logging process.
1. **Camera Lock:** Modify the "Log Surplus Food" file upload component. Add `accept="image/*"` and `capture="environment"` to force live mobile camera usage and prevent gallery uploads.
2. **Proof of Listing:** Once a donation posts successfully and the backend returns the `pickup_qr_hash`, render a visible QR Code component on the Donor's active dashboard so the arriving driver can scan it.

### PHASE 3: NGO View (KYC Firewall & Circuit Breaker)
**Goal:** Secure the receiver side and implement capacity mathematics.
1. **KYC Firewall:** Implement conditional rendering based on `kyc_status`.
   * If `PENDING` or `REJECTED`: Render ONLY a document upload screen ("Verification Required"). Hide all radar/history data.
   * If `APPROVED`: Render the main dashboard.
2. **Capacity Gauge & Math:** * Fetch the NGO's `max_capacity_kg` and `current_inventory_kg`.
   * Display a capacity dial/progress bar calculating `(current_inventory_kg / max_capacity_kg) * 100`.
   * Add a manual "Mark Inventory Distributed" button that sends a PATCH request to the backend to reset/lower the `current_inventory_kg`.
3. **The Circuit Breaker Toggle:** Add a primary switch ("Accepting Deliveries" vs "Storage Full"). Toggling to full turns the UI amber/red, grays out the radar, and updates the backend `capacity_status` to halt routing.
4. **OTP Arriving Card:** Create a dedicated UI component that listens via WebSockets for when a driver enters the 50m geofence. Upon entry, this card must flash and display the 4-Digit OTP for the NGO manager to give to the driver.

### PHASE 4: Volunteer View (Geofencing & The Handshake)
**Goal:** Prove the physical chain of custody using device hardware.
1. **QR Scanner Modal:** When a driver claims a pickup and arrives at the bakery, implement a "Scan Donor QR" button. This must open the device camera, read the Donor's QR code, and POST it to the backend to unlock the route.
2. **Route Mapping:** Upon a successful QR scan, render a `react-leaflet` map displaying the `route_polyline` guiding the driver to the NGO.
3. **Geofenced OTP Lock:** * Implement a `useEffect` utilizing `navigator.geolocation.watchPosition`.
   * Create a "Complete Drop-off" button that remains visually `disabled` until the browser calculates the driver's GPS is strictly within 50 meters of the destination NGO.
   * Once inside the 50m radius, enable the button. Clicking it opens a modal requiring the driver to input the 4-digit OTP provided by the NGO.

### PHASE 5: Backend Synchronization (The "Glue")
**Goal:** Ensure the Node.js backend handles the mathematical state changes driven by the new UI.
1. Ensure the OTP submission endpoint automatically triggers an atomic increment (`$inc` if MongoDB, or `UPDATE` if SQL) adding the donation's estimated weight to the NGO's `current_inventory_kg`.
2. Ensure the Donor tracking UI fetches and displays the NGO's capacity status (e.g., "Delivered to Hope Shelter (Currently at 85% capacity)") to create donor transparency.

**Instructions for Execution:**
Stop here. Confirm you have read and understood the 5 phases, the hardware requirements (Camera/GPS), and the capacity math. Ask me for permission to begin executing Phase 1.