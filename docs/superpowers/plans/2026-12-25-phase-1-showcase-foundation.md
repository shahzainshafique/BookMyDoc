# Phase 1: Showcase Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A visitor can click "Try as doctor" or "Try as patient" and land in a dashboard full of realistic, current data that resets itself nightly, with photos stored so they survive redeploys.

**Architecture:** Demo accounts are ordinary Doctor and Patient documents marked `isDemo: true`, created by one seed module that both a CLI script and an in-process daily timer call. A `DEMO_MODE`-gated route issues normal login tokens for them. Uploaded images move from local disk to MongoDB GridFS behind a small file-store module, served at `/api/files/:id`.

**Tech Stack:** Express, Mongoose 8 (GridFS via `mongoose.mongo.GridFSBucket`), multer memory storage, Jest + Supertest + mongodb-memory-server, React 18 + Redux Toolkit, Playwright for the browser check.

**Spec:** `docs/superpowers/specs/2026-12-25-showcase-roadmap-design.md` (Phase 1)

## Global Constraints

- No new frameworks or services; build on the existing MERN stack.
- Demo accounts skip email verification (`isVerified: true` when seeded).
- Seed data is dated relative to the moment it runs, so it never looks stale.
- Resetting demo data never touches accounts where `isDemo` is not `true`.
- Demo login exists only when `DEMO_MODE=true`; otherwise its route returns 404.
- Images: jpeg/png only, 2 MB max (existing rule, unchanged).
- `profileImage` keeps the shape the client already expects: a path relative to the API origin. New values are `api/files/<id>`; old `uploads/...` values keep working.
- Every server change has Jest tests; CI stays green with no secrets.
- Server tests run with `cd server && npm test` (locally: `MONGOMS_SYSTEM_BINARY=<path to mongod> npm test`).

## Review Focus

1. A real (non-demo) patient books a demo doctor, then the nightly reset runs: the patient's copy of that appointment must be removed too, not left pointing at a deleted doctor. (Test in Task 1.)
2. The server starts in production without `DEMO_MODE`: `/api/demo/login` returns 404 and no reset timer starts. (Tests in Tasks 2 and 3.)
3. Seeding a database that holds real accounts: every non-demo doctor and patient is unchanged afterwards. (Test in Task 1.)
4. A bad file id, or one that doesn't exist, at `/api/files/:id`: 404, never 500. (Test in Task 4.)
5. A demo doctor uploads a photo, then reset runs: the GridFS file is deleted with the account, so storage doesn't grow every day. (Test in Task 4.)

---

### Task 1: Demo seed and reset

**Files:**
- Modify: `server/models/Doctors.model.js`, `server/models/Patients.model.js` (add `isDemo: { type: Boolean, default: false }`)
- Create: `server/demo/demoData.js`, `server/demo/seed.js`
- Test: `server/tests/demo.seed.test.js`

**Interfaces:**
- Produces: `buildDemoData(now: Date) -> { doctors: object[], patients: object[] }` (plain objects, no ids yet; pure, no DB).
- Produces: `resetDemo({ now = new Date() } = {}) -> Promise<{ doctors: number, patients: number, appointments: number }>` in `server/demo/seed.js`. Deletes every `isDemo: true` doctor and patient, pulls appointments that reference a deleted demo doctor from every remaining patient, deletes GridFS files whose `metadata.ownerId` is a deleted demo doctor (call `deleteFilesByOwner` from Task 4 once it exists; until then a no-op guarded by `typeof`), then inserts fresh demo data inside one transaction.
- Produces: exported constants `DEMO_DOCTOR_EMAIL = "demo.doctor@bookmydoc.dev"`, `DEMO_PATIENT_EMAIL = "demo.patient@bookmydoc.dev"`. These two are the accounts demo login uses.

Data shape (builder's call on names): 8 doctors across Cardiology, Dermatology, Pediatrics, Orthopedics, Neurology, General Practice, Ophthalmology, Nutrition, each with `availableSlots` for Mon–Fri 09:00–17:00 (one doctor Tue–Sat); 10 patients with real-looking names and phone numbers. Appointments: the demo doctor gets 4 today, 6 over the next 14 days, 8 completed and 2 cancelled over the past 30 days; the demo patient gets 2 upcoming and 3 past with different doctors; the rest spread so every doctor has some. Both sides of each appointment share a uuid `appointmentId`. Dates are stored as UTC midnight of the calendar day (`Date.UTC(y, m, d)`), matching how booking stores them; times are `"HH:MM"` on the half hour within working hours. Passwords are random (`crypto.randomBytes(24).toString("hex")`) because demo login never uses them.

- [ ] **Step 1: Write the failing tests** in `server/tests/demo.seed.test.js` (use `startDb/clearDb/stopDb` from `tests/helpers.js`):
  - `buildDemoData` with `now = new Date("2027-03-10T15:00:00Z")`: 8 doctors, 10 patients; exactly 4 of the demo doctor's appointments fall on `2027-03-10`; no appointment is at a time outside that doctor's slots; every `appointmentId` appears exactly once on a doctor and once on a patient.
  - `resetDemo` on an empty DB returns `{ doctors: 8, patients: 10 }` and an appointment count > 30; every seeded doctor has `isVerified: true` and `isDemo: true`.
  - Running `resetDemo` twice leaves exactly 8 demo doctors and 10 demo patients (no duplicates).
  - A real doctor and real patient created via the signup routes before `resetDemo` are unchanged afterwards (compare documents before/after, ignoring nothing).
  - A real patient with an appointment pushed to a demo doctor (same `appointmentId` on both sides): after `resetDemo`, that patient has no appointment with that `appointmentId`, and their other appointments remain.
- [ ] **Step 2: Run** `cd server && npx jest tests/demo.seed.test.js` — expected FAIL (`Cannot find module '../demo/seed'`).
- [ ] **Step 3: Implement** the `isDemo` fields, `buildDemoData` in `demoData.js` and `resetDemo` in `seed.js`. Insert doctors with `Doctor.create` (so the password hook runs) inside `session.withTransaction`.
- [ ] **Step 4: Run** the new test file, then the full suite. Expected: all pass (95 existing + new).
- [ ] **Step 5: Commit** `git add server/models server/demo server/tests/demo.seed.test.js && git commit -m "Add demo seed and reset"`

### Task 2: Demo login route

**Files:**
- Create: `server/routes/demo.route.js`, `server/controller/demo.controller.js`
- Modify: `server/app.js` (mount at `/api/demo`), `server/.env.example` (add `DEMO_MODE=true` with a comment: "Enables one-click demo logins and the nightly demo reset. Leave unset outside a demo.")
- Test: `server/tests/demo.login.test.js`

**Interfaces:**
- Consumes: `DEMO_DOCTOR_EMAIL`, `DEMO_PATIENT_EMAIL`, `resetDemo` (Task 1); `signToken` from `middleware/auth.js`.
- Produces: `POST /api/demo/login` with body `{ role: "doctor" | "patient" }`. Response is byte-for-byte the same shape as the normal logins: doctor `{ doctor, token, expiresIn: "86400", userType: "doctor" }`, patient `{ patient, token, expiresIn: "3600", userType: "patient" }`. If the demo account is missing it calls `resetDemo()` once and retries. Unknown role → 400 `{ error: "Unknown demo role" }`.
- The router checks `process.env.DEMO_MODE === "true"` per request (so tests can toggle it) and returns 404 `{ error: "Not found" }` otherwise.

- [ ] **Step 1: Write the failing tests:**
  - With `DEMO_MODE` unset: `POST /api/demo/login {role:"doctor"}` → 404.
  - With `DEMO_MODE=true` on an empty DB: role doctor → 200, `userType === "doctor"`, `doctor.email === DEMO_DOCTOR_EMAIL`, no `password` field; the token then works on `GET /api/doctor/stats` and reports `today === 4`.
  - Role patient → 200 and the token works on `GET /api/patient/get-appointments`.
  - Role `"admin"` → 400.
- [ ] **Step 2: Run** `npx jest tests/demo.login.test.js` — expected FAIL (404 for every case, route not mounted).
- [ ] **Step 3: Implement** the controller and route; mount in `app.js` before the JSON 404 handler.
- [ ] **Step 4: Run** the file, then the full suite — all pass.
- [ ] **Step 5: Commit** `git commit -m "Add one-click demo login"` (with the files above).

### Task 3: Nightly reset and seed command

**Files:**
- Create: `server/demo/schedule.js`, `server/scripts/seed.js`
- Modify: `server/server.js`, `server/package.json` (script `"seed": "node scripts/seed.js"`)
- Test: `server/tests/demo.schedule.test.js`

**Interfaces:**
- Produces: `msUntilNextRun(now: Date, hourUtc: number) -> number` (always > 0 and ≤ 24h) and `scheduleDailyReset(resetFn: () => Promise<unknown>, { hourUtc = 3, now = () => new Date(), log = console.log } = {}) -> { stop(): void }` in `server/demo/schedule.js`. Runs `resetFn` at the next `hourUtc:00` UTC, then every 24h; a failing `resetFn` is logged and does not stop the schedule.
- `server.js`: after `connectDb()` resolves, if `DEMO_MODE === "true"`, call `resetDemo()` once when no demo doctor exists, then `scheduleDailyReset(resetDemo)`. Without `DEMO_MODE`, neither happens.
- `scripts/seed.js`: loads dotenv, connects with `MONGODB_URI`, runs `resetDemo()`, prints the counts, disconnects, exits 0 (1 on error).

- [ ] **Step 1: Write the failing tests** (jest fake timers):
  - `msUntilNextRun(new Date("2027-03-10T02:59:00Z"), 3) === 60_000`; at `03:00:00Z` it is `24*3600*1000`; at `04:00Z` it is `23*3600*1000`.
  - `scheduleDailyReset` with a mock: not called before the first boundary, called once at it, called again 24h later; a rejecting mock still gets the second call; `stop()` prevents further calls.
- [ ] **Step 2: Run** `npx jest tests/demo.schedule.test.js` — FAIL (module missing).
- [ ] **Step 3: Implement** `schedule.js` (chained `setTimeout`, `.unref()` on each timer), the seed script and the `server.js` wiring.
- [ ] **Step 4: Run** the file, the full suite, then by hand: `DEMO_MODE=true` server start against the in-memory DB logs the seed counts once; a second start logs no reseed.
- [ ] **Step 5: Commit** `git commit -m "Reset demo data nightly; add npm run seed"`

### Task 4: Store images in MongoDB (GridFS)

**Files:**
- Create: `server/config/fileStore.js`, `server/routes/file.route.js`
- Modify: `server/controller/doctor.controller.js` (multer `memoryStorage`, save via file store, delete the old file on replace), `server/app.js` (mount `/api/files`; keep the `/uploads` static route for old values), `server/demo/seed.js` (call `deleteFilesByOwner`)
- Test: `server/tests/files.test.js`

**Interfaces:**
- Produces in `fileStore.js` (bucket name `"files"`):
  - `saveFile(buffer: Buffer, { filename: string, contentType: string, ownerId: string }) -> Promise<string>` (the file id as a hex string; `ownerId` stored as `metadata.ownerId`).
  - `openFile(id: string) -> Promise<{ stream: Readable, contentType: string, length: number } | null>` (null for an invalid or unknown id).
  - `deleteFile(id: string) -> Promise<void>` (no error if already gone).
  - `deleteFilesByOwner(ownerIds: string[]) -> Promise<number>`.
- `GET /api/files/:id` streams the file with its content type, `Cache-Control: public, max-age=86400`, and `X-Content-Type-Options: nosniff`; 404 `{ error: "File not found" }` otherwise. Public, because profile photos are public; Phase 3 lab reports will use a separate authenticated route.
- `updateDoctorProfile` stores `profileImage = "api/files/<id>"`. When replacing, it deletes the old GridFS file if the old value starts with `api/files/`, or the old disk file if it starts with `uploads/`.

- [ ] **Step 1: Write the failing tests:**
  - Signed-in doctor uploads a small PNG to `POST /api/doctor/update-doctor-profile/:doctorId` → 200 and `doctor.profileImage` matches `/^api\/files\/[a-f0-9]{24}$/`; `GET /<that path>` → 200, `content-type: image/png`, body equals the uploaded bytes.
  - Uploading a second image: the first id now returns 404.
  - A GIF → 400 and no file is stored (bucket count unchanged); a 3 MB PNG → 400.
  - `GET /api/files/not-an-id` → 404; `GET /api/files/<valid but unknown 24-hex>` → 404.
  - Demo doctor (from `resetDemo`) uploads a photo; after another `resetDemo`, `files.files` has no document with that `metadata.ownerId`.
  - Existing upload tests in `doctor.test.js` still pass (update any that assert the `uploads/` prefix to the new pattern).
- [ ] **Step 2: Run** `npx jest tests/files.test.js` — FAIL.
- [ ] **Step 3: Implement** the file store, route, controller change and the seed hook.
- [ ] **Step 4: Run** the full suite — all pass.
- [ ] **Step 5: Commit** `git commit -m "Store uploaded images in MongoDB GridFS"`

### Task 5: "Try as doctor" / "Try as patient" buttons

**Files:**
- Create: `client/src/Components/common/DemoButtons.jsx`
- Modify: `client/src/Hooks/useAuthCall.js` (add `demoLogin`), `client/src/Pages/landing/landing.jsx` (hero section), `client/src/Pages/auth/doctor/LoginDoc.jsx`, `client/src/Pages/auth/patient/LoginPatient.jsx` (above the form, with an "or sign in" divider)

**Interfaces:**
- Consumes: `POST /api/demo/login` (Task 2).
- Produces: `demoLogin(role: "doctor" | "patient") -> Promise<object>` in `useAuthCall`. On success it does exactly what `loginDoctor`/`loginPatient` do on success (`loginSuccess`, the two cookies, navigate to `/docdash` or `/patientdash`). On a 404 it shows `toast.info("The demo isn't available on this server.")`; on other errors `toast.error`.
- `DemoButtons({ only?: "doctor" | "patient" })`: two buttons, "Try as doctor" and "Try as patient" (or one, when `only` is set), disabled with a spinner label "Opening demo…" while the request runs, `data-testid="demo-doctor"` / `"demo-patient"`.

- [ ] **Step 1: Implement** the hook function, the component and the three placements (landing shows both; each login page shows both, so a visitor on the wrong page still gets in).
- [ ] **Step 2: Run** `cd client && npm run lint && npm run build` — no errors.
- [ ] **Step 3: Browser check** (Playwright script in the scratchpad, against a `DEMO_MODE=true` server on an in-memory DB): from `/`, click `demo-doctor` → `/docdash` with `stat-today` showing 4 and four rows in Today's Appointments; log out, click `demo-patient` → `/patientdash` with doctors listed; no console errors. With `DEMO_MODE` unset, clicking shows the info toast and stays on the page.
- [ ] **Step 4: Commit** `git commit -m "Add one-click demo buttons"`

### Task 6: Deployment config and README

**Files:**
- Create: `render.yaml` (web service rooted at `server/`, `npm ci` / `npm start`, health check `/api/health`, env vars listed with `sync: false` for secrets: `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`, SMTP_*, plus `DEMO_MODE=true`, `NODE_ENV=production`), `client/vercel.json` (SPA rewrite of every path to `/index.html`)
- Modify: `server/app.js` (`GET /api/health` → 200 `{ ok: true }`), `server/tests/auth.test.js` (one test for it), `README.md`, `ROADMAP.md`

- [ ] **Step 1: Write the failing health test**, run it (FAIL), add the route, run (PASS).
- [ ] **Step 2: Write the config files.**
- [ ] **Step 3: README:** a "Live demo" line at the top (placeholder link text "coming soon" until deployed), a "Demo mode" section (`DEMO_MODE`, `npm run seed`, the 03:00 UTC reset), and an "Architecture" section: request flow (React → Express → Mongoose → MongoDB), the token and role checks, why appointments are stored on both doctor and patient and kept in sync by transactions, GridFS for files, and how tests run against a real in-memory replica set. ROADMAP: mark Phase 1 items done, link the spec.
- [ ] **Step 4: Run** server tests, client lint and build — all pass.
- [ ] **Step 5: Commit** `git commit -m "Add deploy config, health check and architecture docs"`
- [ ] **Step 6 (blocked on the owner's accounts): Deploy.** Create the Atlas cluster, Render service and Vercel project; set `VITE_BACKEND_URL` on Vercel and `CLIENT_ORIGIN` on Render to each other's URLs; run the Task 5 browser check against the live URLs; put the live link in the README.
