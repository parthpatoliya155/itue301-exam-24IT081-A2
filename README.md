# MediSlot Clinic Appointment Booking System

**Practical Set B — ITUE301 Open-Book Practical Examination (CSPIT, CHARUSAT)**

## Objective
Build a full-stack clinic appointment booking platform where patients can register, log in, book appointments without double-booking conflicts, filter and cancel bookings, and where doctor listings are cached in memory while SMS reminders are processed asynchronously.

## Technologies Used
- **Frontend:** React 18, Vite, React Router v6, Fetch API, Context API (`AuthContext`)
- **Backend:** Node.js, Express.js, JWT (`jsonwebtoken`), `bcryptjs`, `node-cache`, Node.js `EventEmitter`
- **Database:** MongoDB with Mongoose

## Features
- JWT-based authentication (`patient` and `doctor` roles) with protected routes
- Live consultation fee calculation (`video` visit = 80% of doctor's `consultationFee`, rounded to nearest rupee)
- Client-side appointment filtering by status and visit type + single-item state update on cancel
- Lazy-loaded `DoctorPanel` route (`React.lazy` + `Suspense`) producing a separate Vite chunk
- Middleware pipeline (`requestLogger`, `authGuard`, `authorize`, `validateAppointment`, `notFound`, `errorHandler`)
- Slot double-booking prevention (`409 Conflict`) and forward-only status transitions
- In-memory caching (`node-cache`, 60s TTL) with `X-Cache: MISS / HIT` and cache invalidation
- Event-driven 2-second async SMS reminder using `EventEmitter` without blocking HTTP responses

## Project Structure
```text
d:\24it081/
├── backend/
│   ├── events/
│   │   └── appointmentEvents.js
│   ├── listeners/
│   │   └── reminderListener.js
│   ├── middleware/
│   │   ├── authGuard.js
│   │   ├── authorize.js
│   │   ├── errorHandler.js
│   │   ├── notFound.js
│   │   ├── requestLogger.js
│   │   └── validateAppointment.js
│   ├── models/
│   │   ├── Appointment.js
│   │   ├── Doctor.js
│   │   └── User.js
│   ├── routes/
│   │   ├── appointmentRoutes.js
│   │   ├── authRoutes.js
│   │   └── doctorRoutes.js
│   ├── utils/
│   │   └── cache.js
│   ├── .env.example
│   ├── package.json
│   ├── seed.js
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── AppointmentCard.jsx
│   │   │   ├── NavBar.jsx
│   │   │   └── ProtectedRoute.jsx
│   │   ├── context/
│   │   │   └── AuthContext.jsx
│   │   ├── pages/
│   │   │   ├── BookAppointmentPage.jsx
│   │   │   ├── DoctorPanel.jsx
│   │   │   ├── LoginPage.jsx
│   │   │   └── MyAppointmentsPage.jsx
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── HOW_TO_RUN.txt
└── README.md
```

## MongoDB Setup & Run Instructions

### 1. MongoDB Setup
1. Ensure MongoDB Community Server is running locally on `mongodb://127.0.0.1:27017` (or set a MongoDB Atlas URI in `backend/.env`).
2. Copy `backend/.env.example` to `backend/.env` and set `PORT`, `MONGO_URI`, and `JWT_SECRET` (never commit `.env` to GitHub).
3. Seed initial doctors and test accounts:
   ```bash
   cd backend
   npm install
   node seed.js
   ```
   Seeded accounts:
   - **Patient:** `patient@medislot.com` / `Patient@123`
   - **Doctor:** `doctor@medislot.com` / `Doctor@123`

### 2. Start the Backend
The backend starts with `node server.js` or `npm start`:
```bash
cd backend
npm start
```
Server runs on `http://localhost:5000`.

### 3. Start the Frontend
Copy `frontend/.env.example` to `frontend/.env` (`VITE_API_URL=http://localhost:5000`), then run:
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## Important API Endpoints (`/api/v1`)

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Register a patient (`bcrypt` hash, role forced to `patient`) |
| `POST` | `/api/v1/auth/login` | Public | Verify password and issue 1-hour JWT (`id`, `role`) |
| `GET` | `/api/v1/doctors` | Public | List doctors with fees (cached for 60s via `node-cache`) |
| `PATCH` | `/api/v1/doctors/:id` | Doctor | Toggle `isAvailable` and invalidate doctor cache |
| `POST` | `/api/v1/appointments` | Patient | Book appointment, compute fee, emit reminder event |
| `GET` | `/api/v1/appointments/my` | Patient | Get logged-in patient's appointments (sorted newest first) |
| `PATCH` | `/api/v1/appointments/:id/cancel` | Owner | Cancel own `booked` appointment (`403` if not owner) |
| `PATCH` | `/api/v1/appointments/:id/status` | Doctor | Advance status: `booked → checked-in → in-consultation → completed` |

---

## Task 3: Richardson Maturity Model Level
This API reaches **Richardson Maturity Model Level 2** because it models clinic entities as distinct resource URIs (`/doctors`, `/appointments`) and uses proper HTTP methods (`GET`, `POST`, `PATCH`) along with semantic HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`). It does not reach Level 3 because JSON responses do not include HATEOAS hypermedia links for discovering subsequent actions.

---

## Task 2: Lazy Loading Bundle Size Comparison
Measured using `npm run build` (`vite build`) before and after splitting `DoctorPanel` with `React.lazy + Suspense`:

| Build Configuration | Main JS Bundle (`index-*.js`) | Separate `DoctorPanel` Chunk |
| :--- | :--- | :--- |
| **Before Lazy Loading** (static import) | `175.46 kB` (`56.55 kB` gzip) | None (bundled into main JS) |
| **After Lazy Loading** (`React.lazy`) | `176.37 kB` (`57.04 kB` gzip) | `0.37 kB` (`0.27 kB` gzip) (`DoctorPanel-DE9tnODH.js`) |

---

## Task 5(b): Cache Response-Time Evidence (`GET /api/v1/doctors`)
Measured response times across 3 `MISS` requests (initial fetch and after cache invalidation) and 3 `HIT` requests (served from `node-cache`):

| Cache Status | Request 1 (ms) | Request 2 (ms) | Request 3 (ms) | Average (ms) |
| :--- | :---: | :---: | :---: | :---: |
| **MISS** (MongoDB query, server log) | 31 | 6 | 4 | **13.67 ms** |
| **HIT** (`node-cache`, server log) | 2 | 1 | 1 | **1.33 ms** |

*(End-to-end HTTP round-trip measured from client: MISS average `69.68 ms` vs HIT average `5.00 ms`.)*

**Interpretation:** Cache hits are roughly 10x faster on the server (`1.33 ms` vs `13.67 ms`) because `node-cache` returns the serialized doctor list directly from process RAM instead of performing a MongoDB query and network round-trip.

---

## Task 5(d): Scaling Analysis (3 Instances Behind a Load Balancer)
Running 3 backend instances violates stateless service design because `node-cache` and `EventEmitter` store state inside each instance's local memory: invalidating `doctors:all` on instance 1 leaves stale data on instances 2 and 3, and in-process `EventEmitter` events are lost if that instance restarts. Additionally, the read-then-write slot-clash check creates a race condition when two patients book the same slot on different instances simultaneously, allowing double bookings. To stay stateless and safe at scale, replace `node-cache` with a shared **Redis** cache, replace the in-process `EventEmitter` with a durable message broker (**BullMQ/Redis** or **RabbitMQ**), and enforce slot uniqueness at the database level using a **MongoDB partial unique index** on `{ doctorId: 1, date: 1, timeSlot: 1 }` where `status !== 'cancelled'` (or MongoDB transactions).
