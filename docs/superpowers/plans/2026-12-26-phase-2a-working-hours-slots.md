# Phase 2a: Working Hours and Open-Slot Booking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Doctors set weekly working hours; patients and doctors book or reschedule only into open 30-minute slots; the server rejects anything else.

**Architecture:** One pure module (`server/lib/schedule.js`) owns the rules: valid hours, the slots of a day, and whether a date and time can be booked. Two read endpoints expose a day's slots; the four write paths (patient book, patient reschedule, doctor create, doctor reschedule) call the same check. The client gets two components: a working-hours editor (signup and profile) and a slot picker (every booking and rescheduling form).

**Tech Stack:** Express, Mongoose, Jest + Supertest, React 18, react-hook-form.

**Spec:** `docs/superpowers/specs/2026-12-25-showcase-roadmap-design.md` (Phase 2, "Working hours and open-slot booking")

## Global Constraints

- Slot length 30 minutes. One working range per weekday (`availableSlots: [{ dayOfWeek, startTime, endTime }]`, the existing schema).
- Days are `"Sunday"` … `"Saturday"`; times are `"HH:MM"` 24-hour, on :00 or :30.
- Dates are calendar days `YYYY-MM-DD`, stored as UTC midnight (as today).
- Doctors with no hours set (accounts from before this change) are treated as Mon–Fri 09:00–17:00, so they stay bookable.
- The server rejects past dates (day before the server's UTC today). The client hides today's times that have already passed on the visitor's own clock.
- Error messages: `"Pick a time within the doctor's working hours"`, `"That date has already passed"`, `"That time is already booked"`, `"Invalid date or time"`.

## Review Focus

1. A doctor with no `availableSlots` (legacy account) is still bookable Mon–Fri 09:00–16:30. (Task 1 test.)
2. Rescheduling an appointment into its own current slot must not count as a clash with itself. (Task 3 test.)
3. A cancelled appointment frees its slot. (Task 1 test.)
4. Hours saved with end before start, a duplicate day, or a time like "9:15" are rejected with 400, not saved. (Task 4 test.)
5. A date string like "2027-02-30" or "tomorrow" is a 400, never a 500. (Task 1 and Task 3 tests.)

---

### Task 1: Schedule rules

**Files:** Create `server/lib/schedule.js`; Test `server/tests/schedule.test.js`

**Interfaces (Produces):**
- `SLOT_MINUTES = 30`, `DAYS` (Sunday-first), `DEFAULT_HOURS` (Mon–Fri 09:00–17:00).
- `parseDayKey(s) -> Date | null` (UTC midnight; null if not a real calendar date).
- `validateHours(input) -> { slots } | { error: string }` (array, known days, no duplicates, `HH:MM` on :00/:30, start < end).
- `hoursFor(doctor) -> slots` (doctor's `availableSlots`, or `DEFAULT_HOURS` when empty).
- `daySlots(doctor, dayKey, { ignoreAppointmentId } = {}) -> [{ time, available }]` (every slot in that day's range; `available` false when a non-cancelled appointment other than `ignoreAppointmentId` holds it; `[]` on a non-working day).
- `checkBookable(doctor, dayKey, time, { now = new Date(), ignoreAppointmentId } = {}) -> null | string` (one of the Global Constraints messages).

- [ ] Tests: legacy doctor gets 16 slots on a Monday and none on Sunday; a booked time is unavailable and a cancelled one available; `ignoreAppointmentId` frees its own slot; `checkBookable` returns each message for: 08:30, yesterday, a booked time, `"2027-02-30"`, `"9:15"`; `validateHours` rejects end ≤ start, duplicate day, "Funday", "09:15", a non-array; accepts and returns a valid week.
- [ ] Run, see FAIL; implement; run, PASS; commit "Add schedule rules for working hours and slots".

### Task 2: Slot endpoints

**Files:** Modify `server/routes/patient.route.js`, `server/routes/doctor.route.js`, controllers; Test `server/tests/slots.test.js`

**Interfaces (Produces):**
- `GET /api/patient/doctors/:doctorId/slots?date=YYYY-MM-DD` (patient token) → `{ date, slots: [{ time, available }] }`; 400 bad id or date; 404 unknown doctor.
- `GET /api/doctor/slots?date=YYYY-MM-DD[&ignore=<appointmentId>]` (doctor token, own calendar) → same shape. The patient route accepts `ignore` too.

- [ ] Tests: patient sees a booked slot as unavailable; doctor sees own; bad date 400; unknown doctor 404; no token 401.
- [ ] FAIL → implement → PASS → commit "Add day slot endpoints".

### Task 3: Enforce slots on every booking path

**Files:** Modify `server/controller/patient.controller.js` (`bookAppointment`, `reScheduleAppointment`), `server/controller/doctor.controller.js` (`createDocAppointment`, `rescheduleAppointment`), `server/tests/helpers.js` (`futureDate` moves to the next weekday so legacy-hours tests don't fail at weekends); Test `server/tests/booking.rules.test.js`

- [ ] Tests (each path): outside hours → 400 hours message; past → 400; taken → 400 "That time is already booked"; invalid date → 400; reschedule into its own current slot succeeds; existing suites still pass.
- [ ] FAIL → replace the old conflict aggregates with `checkBookable` (one `Doctor.findById` each) → PASS → commit "Only allow bookings in open slots".

### Task 4: Doctors set their hours

**Files:** Server: `createDoctor` and `updateDoctorProfile` validate `availableSlots` with `validateHours` (400 on error; multipart sends it as a JSON string). Client: create `client/src/Components/common/WorkingHoursEditor.jsx` (`{ value, onChange }`, a row per weekday with an on/off checkbox and start/end selects in 30-minute steps); use it in signup (replacing the "Working Days"/"Working Hours" inputs in `Constants/data.js` and `StepForm.jsx`) and in `Pages/dashboard/doctor/Profile.jsx`. Test: `server/tests/hours.test.js`.

- [ ] Tests: signup with valid hours stores them; with bad hours 400 and no account; profile update with valid hours saves, with bad hours 400 and unchanged.
- [ ] FAIL → implement server → PASS; client lint + build; commit "Let doctors set working hours".

### Task 5: Slot picker in the booking and rescheduling forms

**Files:** Create `client/src/Components/common/SlotPicker.jsx` (`{ loadSlots(date) -> Promise<slots>, value, onChange, ignoreAppointmentId }`: a date input, then a grid of time buttons, taken ones disabled, today's past times hidden); add `getSlots` to `usePatientCall` and `useDocCall`; use it in `PatientDashboard.jsx` (booking modal; location defaults to "Clinic"), `MyAppointments.jsx` (reschedule), `DocTodayApp.jsx` (reschedule) and `AddAppointment.jsx`.

- [ ] Client lint + build.
- [ ] Browser check against the demo: patient books Dr. Okafor at a free slot (it then shows as taken), a taken slot is disabled, reschedule moves an appointment, doctor reschedules today's appointment.
- [ ] Commit "Pick appointment times from open slots"; update README "How sign-in works"/ROADMAP.
