<<<<<<< HEAD
# TICKET ORBIT — Part 1: Smart Booking & Dynamic Seat Management System

> **Beyond Ticket Booking, Towards Intelligent Railway Travel.**

Ticket Orbit is a modular full-stack railway reservation platform built around **Dynamic Seat Reallocation**—allowing the same physical seat to serve multiple non-overlapping journey segments safely via MongoDB ACID transactions and segment-key uniqueness constraints.

*(Demo railway data only. Not affiliated with or connected to official Indian Railways systems.)*

## Architecture Overview

- **`backend/`**: Node.js, Express, Mongoose, Socket.IO, JWT, QRCode, Swagger OpenAPI (`/api/docs`), Firebase Admin SDK adapter.
- **`frontend/`**: React 18, Vite, Tailwind CSS, React Router, Framer Motion, Lucide React, Axios, `qrcode.react`, `socket.io-client`.

### Core Innovation: Dynamic Seat Allocation
- Station stops along a `TrainRoute` are indexed (`0..N-1`).
- Every journey `fromStation → toStation` resolves to half-open segment `[fromIndex, toIndex)`.
- Two allocations `[a1, b1)` and `[a2, b2)` overlap iff `a1 < b2 && b1 > a2`.
- Example: On `Bhopal (0) → Itarsi (1) → Nagpur (2) → Raipur (3)`, Passenger A (`BPL→ET`), Passenger B (`ET→NGP`), and Passenger C (`NGP→R`) can all sit in the exact same physical berth `B1-1`.
- Concurrency safety is enforced by MongoDB sessions (`withTransaction`) **and** a partial unique index on `SeatAllocation.activeSegmentKeys` (`status: 'ACTIVE'`).

## Quick Start

### 1. Backend
```bash
cd backend
cp .env.example .env
npm install
npm run dev
```
- Runs on `http://localhost:5000`
- Swagger API Docs: `http://localhost:5000/api/docs`
- Uses `MONGODB_URI` if running locally, or automatically starts an in-memory MongoDB ReplicaSet (`USE_IN_MEMORY_DB=auto`) and seeds demo railway data on first boot.
- Demo credentials: `demo@ticketorbit.dev` / `Orbit@2026`

### 2. Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
- Runs on `http://localhost:5173`

### 3. Run Automated Tests (All 12 Scenarios)
```bash
cd backend
npm test
```

## Future Ecosystem Readiness
Modular hooks (`ecosystemMeta`, `partMeta`, `metadata`, separated domain services) are structured for:
- **Part 2**: AI & Intelligent Prediction System
- **Part 3**: Real-Time Journey Management System
- **Part 4**: Passenger Assistance & Travel Services
- **Part 5**: Admin, Analytics & Business Management


---

## Part 2: AI & Intelligent Prediction System

### 1. Python FastAPI AI Microservice (`ai-service/`)
```bash
cd ai-service
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000
```
- Secures internal endpoints with `X-Internal-Service-Key` (`AI_INTERNAL_KEY`).
- Trains & evaluates `GradientBoostingClassifier`, `RandomForestClassifier`, `LogisticRegression`, `GradientBoostingRegressor`, and `RandomForestRegressor` on a structured synthetic railway dataset (`2,600` records) using strictly pre-prediction features (zero data leakage).

### 2. Integrated Node.js & Frontend Pages
- Node.js exposes `/api/ai/*` endpoints, merges live MongoDB inventory/cancellation counts, logs predictions into `PredictionLog`, and protects Admin metrics under `ADMIN` role.
- **AI Prediction Hub**: `/ai-insights`
- **Admin AI Analytics**: `/admin/ai-analytics` (Demo Admin: `admin@ticketorbit.dev` / `Admin@2026`)


---

## Part 3: Real-Time Journey Management System

### Key Capabilities & Endpoints (`/api/journey/*`)
- **Live Train Status & Delay Alerts**: `GET /api/journey/train-status/:trainId`, `GET /api/journey/train-status/:trainId/history`, `POST /api/journey/train-status/:trainId/simulate` (Staff/Admin).
- **Connecting Journey Protection**: `POST/GET /api/journey/connections`, `GET /api/journey/connections/:id` (calculates `LOW` / `MEDIUM` / `HIGH` transfer risk without modifying bookings).
- **Platform & Coach Finder**: `GET /api/journey/platform/:trainId`, `GET /api/journey/coaches/:trainId`.
- **QR Boarding Verification**: `GET /api/journey/boarding-pass/:bookingId` (HMAC-signed zero-PII token), `POST /api/journey/verify-boarding` (`STAFF`/`ADMIN` only, rejects invalid & duplicate scans).
- **Real-Time Occupancy**: `GET /api/journey/occupancy/:trainId` & `/coaches` (strictly live Part 1 inventory).
- **Journey Interruptions & Alternative Trains**: `GET/POST /api/journey/interruptions`, `GET /api/journey/alternatives` (sorted by earliest departure, earliest arrival, shortest, fewest connections, lowest fare).
- **Demo Station Staff Account**: `staff@ticketorbit.dev` / `Staff@2026`.


---

## Part 4: Passenger Assistance & Travel Services

### Implemented Modules & Endpoints (`/api/services/*`)
- **Smart Travel Expense Calculator**: `POST/GET /api/services/expenses`, `GET/PUT/DELETE /api/services/expenses/:id` (category-wise breakdown, group split, estimated vs actual, CSV report export).
- **Smart Food Ordering & Demo Vendor**: `GET/POST/PATCH /api/services/food`, `POST/GET /api/services/food/orders`, `PATCH /api/services/food/orders/:id/status` (simulated catering menu, cart, station delivery).
- **Complaint Management**: `POST/GET /api/services/complaints`, `PATCH /api/services/complaints/:id/status` (validated optional image upload <= 2MB, admin response workflow).
- **Smart Lost & Found**: `POST/GET /api/services/lost-found`, `/search`, `/:id/claim`, `/claims/my`, `/claims/all`, `/claims/:id/status` (automatic item matching, sanitized public search, admin verification prior to return).
- **Accessibility & Emergency Assistance**: `/api/services/accessibility/*` and `/api/services/emergency/*` (station accessibility directory, staff queues, verified emergency helpline guidance + clear prototype disclaimer).
- **Smart Travel Companion**: `GET /api/services/travel-companion`, `GET/POST/PATCH /api/services/travel-companion/reminders/*`.


---

## Part 5: Admin, Analytics & Business Management System

### Implemented Modules & Endpoints (`/api/admin/*`)
- **Centralized Admin Dashboard**: `GET /api/admin/dashboard`, `/dashboard/analytics` (real MongoDB aggregations with `today`, `7d`, `30d`, `90d`, and `custom` date filters).
- **Train, Route, Station & Coach Management**: `GET/POST/PUT/DELETE /api/admin/trains`, `GET/POST /api/admin/stations`, `GET /api/admin/trains/:id/coaches`.
- **Passenger & Role-Based Admin Management**: `GET /api/admin/passengers`, `GET /api/admin/passengers/:id`, `PATCH /api/admin/passengers/:id/status`, `PATCH /api/admin/passengers/:id/role`, `GET/POST/PUT /api/admin/roles`, `GET /api/admin/permissions`.
  - Granular backend RBAC roles: `SUPER_ADMIN`, `TRAIN_MANAGER`, `BOOKING_MANAGER`, `CUSTOMER_SUPPORT`, `FOOD_VENDOR_MANAGER`, `ANALYTICS_VIEWER`.
- **Unified Bookings, AI, Operations, Support & Vendors**:
  - `GET /api/admin/bookings`, `/bookings/analytics`, `/waiting-list`
  - `GET /api/admin/ai/analytics`, `/ai/model-performance`
  - `GET /api/admin/operations`, `/operations/occupancy`
  - `GET /api/admin/support/{complaints,lost-found,accessibility,emergency}`
  - `GET/POST/PUT/PATCH /api/admin/vendors`
- **Simulated Revenue & Financial Reports**: `GET /api/admin/revenue/overview`, `/revenue/transactions`, `POST /api/admin/reports/generate`, `GET /api/admin/reports`, `GET /api/admin/reports/:id/download` (supports **PDF**, **CSV**, and **XLSX** exports).
- **Audit Logs & System Monitoring**: `GET /api/admin/audit-logs`, `GET /api/admin/system/health`, `GET /api/admin/system/logs`, protected by `express-rate-limit`.
=======
# ticket_orbit
>>>>>>> 7d423ca08fd3a99518990540c98ced2700f5d587
