# Phase 2b: Patient-Side Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The patient's book, cancel and reschedule flows behave and read like a finished product, and a browser test suite in CI proves it.

**Architecture:** Server: the patient's cancel and reschedule return 400/404 with plain messages instead of 500s, refuse cancelled or completed appointments, and no longer compute a fee nobody charges. Client: My Appointments splits Upcoming from Past, asks before cancelling, and the slot picker reloads after a booking or a "taken" error. A new `e2e/` package runs Playwright against an in-memory MongoDB, the real API in demo mode and the Vite dev server.

**Tech Stack:** Express, Jest + Supertest, React 18, Playwright Test 1.63.0, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-25-showcase-roadmap-design.md` (Phase 2, "Patient side polish")

## Global Constraints

- No cancellation fee anywhere: not computed, not returned, not shown.
- Messages: `"This appointment can't be changed any more"` (cancelled or completed, 409), `"Appointment not found"` (404), `"Missing or invalid appointment details"` (400).
- An appointment is upcoming when its status is pending or rescheduled and its day (UTC key) is today or later by the visitor's local day; everything else is past.
- `@playwright/test` pinned to 1.63.0 (the preinstalled browser build).

## Review Focus

1. Cancelling or rescheduling an already-cancelled appointment is refused (409), not revived. (Task 1 tests.)
2. A patient can't cancel or reschedule another patient's appointment id (404). (Task 1 test.)
3. The doctor's cancel also drops the fee and existing doctor tests still pass. (Task 1.)
4. A pending appointment whose day has passed shows under Past with no buttons. (Task 2, checked in Task 3's browser test via seed data: the demo patient has past appointments.)
5. The browser suite starts from a clean seeded database every run and doesn't depend on the day of the week. (Task 3.)

---

### Task 1: Server: no fee, clear errors, no reviving

**Files:** `server/controller/patient.controller.js` (`cancelAppointment`, `reScheduleAppointment`), `server/controller/doctor.controller.js` (`cancelAppointment` fee only), `server/tests/patient.test.js`, `server/tests/doctor.test.js`, new `server/tests/patient.changes.test.js`.

- [ ] Tests: cancel response has no `cancellationFee` (patient and doctor); cancel twice → 409 with the message; reschedule a cancelled one → 409; another patient's id → 404; missing ids → 400.
- [ ] FAIL → implement (find the appointment first, decide 404/409, then the transaction) → PASS → full suite → commit "Patient cancel and reschedule: clear errors, no fee".

### Task 2: My Appointments and the slot picker

**Files:** `client/src/Pages/dashboard/patient/MyAppointments.jsx`, `client/src/Components/common/SlotPicker.jsx` (`refreshKey` prop added to the load effect's deps), callers in `PatientDashboard.jsx`, `DocTodayApp.jsx`, `AddAppointment.jsx` bump it after a success or an error.

- [ ] Upcoming and Past sections (headings, counts, `data-testid="upcoming"` / `"past"`); Past rows have no buttons.
- [ ] Cancel opens a confirm modal naming the doctor, date and time; confirming toasts "Appointment cancelled."
- [ ] Lint + build; commit "Clearer My Appointments; slot picker reloads after changes".

### Task 3: Browser tests in CI

**Files:** `e2e/package.json`, `e2e/playwright.config.js`, `e2e/stack.cjs` (in-memory replica set + API on port 5055 with `DEMO_MODE=true`), `e2e/tests/patient.spec.js`, `.github/workflows/ci.yml` (job "Browser tests"), README "Tests and checks".

- [ ] Spec: demo patient books the first free slot on the next weekday with Dr. Okafor, sees it under Upcoming, the slot is then taken, reschedules it, cancels it with the confirm, sees it under Past as cancelled and no "Fee" text anywhere; a past appointment from the seed shows under Past with no buttons.
- [ ] `npx playwright test` passes locally; commit "Add browser tests for the patient flows".
