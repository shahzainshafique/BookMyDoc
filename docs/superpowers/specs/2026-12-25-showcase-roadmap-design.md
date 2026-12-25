# BookMyDoc showcase roadmap: design

Date: 2026-12-25. Status: direction approved in conversation ("Yes looks good. You can go ahead"). Items marked **(my call)** were not discussed and can be changed.

## Intent

BookMyDoc is a portfolio showcase, not a product launch. If real leads appear, scaling it for real clinics (privacy compliance, payments, SMS) is a separate, later conversation.

It has two audiences, weighted equally:

- **Hiring managers** judging engineering: clean code, tests per feature, CI, security, and an architecture write-up the owner can talk through in an interview.
- **Potential clients** judging whether the owner can ship a product like theirs: a polished live demo, realistic data, standout features.

Success looks like: a visitor opens the live link, clicks "Try as patient" or "Try as doctor", and walks through booking, a video visit, a lab report summary and the health timeline without a dead end, a broken screen or a signup wall.

## Goals

1. Basics first, so a visitor never hits a dead end.
2. Then a few advanced features done end to end.
3. Every feature ships with server tests and a browser check, and keeps CI green.

## Non-goals (for now)

- Privacy/health-data compliance (HIPAA, GDPR, local rules), real payments, SMS.
- Mobile apps. The web app should work on a phone browser, nothing more.
- Scale beyond a demo's traffic.

## Anti-goals (would be a failure even if it technically works)

- Many half-working features. One feature that works end to end beats five that break on the second click.
- A demo that needs signup and email verification before anything can be seen.
- A public demo that anyone can use to run up the owner's AI or hosting bill.
- Seeded demo data that visitors can wreck for the next visitor.

## Constraints from the existing app

- MERN: Express + Mongoose server, React 18 + Vite + Redux Toolkit client. Build on these; no framework changes.
- Appointments are stored twice, embedded in both the Doctor and Patient documents, linked by a shared `appointmentId` and written in a transaction. MongoDB must be a replica set (Atlas works).
- The Doctor model already has `availableSlots` (dayOfWeek, startTime, endTime), but the signup form's working days and hours are never saved, and patients can book any time.
- Doctor sidebar links Calendar, Statistics and Chat lead nowhere.
- Profile photos are saved to the server's local disk, which free hosting tiers wipe on each deploy.

## Approaches considered for the order of work

1. **Showcase foundation first, then basics, then advanced (chosen, my call; the direction was approved).** Deploy early with demo logins and seed data, so every later feature is visible the day it lands and gets checked on the real hosted setup.
2. Basics, then advanced, deploy last. Simpler at first, but hosting problems (disk wiped on deploy, CORS, cold starts) surface only at the end, when they're expensive to fix.
3. Advanced features first, for the "wow". Rejected: they sit on top of booking and patient flows that aren't fully tested yet, and anti-goal 1 says half-working features hurt more than they help.

## The phases

Each phase is one or more pull requests with its own implementation plan. Each advanced feature gets a short design of its own before it's built, because each is an independent project.

### Phase 1: showcase foundation

- **Demo logins.** "Try as doctor" and "Try as patient" buttons on the landing and login pages sign straight into seeded demo accounts. Demo accounts skip email verification.
- **Seed data.** A script creates about 8 doctors across specialties with working hours, about 10 patients, and past, today's and upcoming appointments, all dated relative to today so the data never looks stale.
- **Demo reset.** The seed runs again nightly and on demand, so one visitor's cancellations don't spoil the next visit **(my call)**.
- **Hosting (my call, pending the owner's accounts):** API on Render, client on Vercel, database on MongoDB Atlas free tier. Profile photos, and later lab reports, move from local disk into MongoDB (GridFS), so they survive deploys without adding a storage service **(my call)**.
- **Architecture section in the README** and a link to the live demo.

### Phase 2: basics

- **Working hours and open-slot booking.** Doctors set weekly hours (signup and profile). Patients pick from open 30-minute slots **(my call: slot length)**. The server rejects bookings outside working hours or in the past, as well as double bookings.
- **Patient side polish.** Booking, cancelling and rescheduling checked end to end and covered by browser tests, with clear errors. The cancellation fee shown to patients today is dropped, since nothing charges it **(my call)**.
- **Doctor sidebar.** Calendar becomes a week view of appointments. Statistics becomes simple charts from the existing stats data. Chat is hidden until Phase 3 builds it.
- **Appointment emails.** Confirmation, cancellation and reschedule emails, using the existing SMTP setup. Demo accounts get no emails (their addresses are fake); the email is logged instead.

### Phase 3: advanced, in this order (my call)

1. **Lab reports with AI summaries.** A patient or doctor uploads a PDF or photo of a lab report to an appointment or the patient record. Claude reads it and returns a plain-language summary for the patient, a clinical summary for the doctor, and a table of values with out-of-range flags. A "not medical advice" note stays visible. First because it's the most impressive per hour of work and needs no real-time infrastructure.
2. **Patient health timeline.** One scrolling page of appointments, lab reports and (later) visit notes. Cheap once lab reports exist, and it ties the features together.
3. **AI symptom checker.** A patient describes symptoms. Claude suggests which specialty to see and how urgent it seems, with a hard "call emergency services" response for red flags, and links straight to booking with doctors of that specialty.
4. **Video visits.** A "Join video visit" button on today's appointments for both sides, through a hosted video service. Gets its own design (service choice, cost, how the demo works when only one person is there).
5. **AI visit notes.** After a video visit, a transcript becomes structured notes (complaint, findings, plan, follow-ups) that the doctor reviews and edits before they're saved to the timeline. Depends on video visits and a speech-to-text step, settled in that feature's design.
6. **Live chat** between doctor and patient, which also brings back the sidebar's Chat link.

## Cross-cutting decisions

- **AI provider: Claude via the official `@anthropic-ai/sdk`** in the Express server, never from the browser **(my call)**. Default model `claude-opus-5-6`, with adaptive thinking, structured outputs for anything the UI renders as fields, and refusal fallbacks on. Lab reports go in as PDF or image blocks directly, with no separate OCR step. Opus 5.6 requires the API account to keep 30-day data retention, fine for a showcase with fake data.
- **Cost guardrails for the public demo:** AI routes are rate-limited per account and per IP, with a daily cap across the whole app, after which AI features show a friendly "demo limit reached, try tomorrow" message. Seeded demo data ships with pre-generated summaries, so most visitors see results without making a new AI call.
- **Tests:** every server feature gets Jest/Supertest tests, and AI calls are mocked in tests so CI never needs an API key or spends money. Every visitor-facing flow gets a Playwright check.
- **Secrets:** `ANTHROPIC_API_KEY`, SMTP and hosting secrets live only in hosting env settings and `server/.env`, documented in `.env.example`.

## Left to the builder

- Exact UI layouts, following the existing Tailwind style.
- Seed data contents (names, specialties, appointment spread).
- Rate-limit numbers and the daily AI cap, tuned once real per-call costs are measured.

## Open questions for the owner (needed before Phase 1's deploy step, not before coding)

- Hosting accounts: can they create free Render, Vercel and MongoDB Atlas accounts (or name ones they prefer)?
- An Anthropic API key and a monthly spending limit they're comfortable with for the public demo (needed by Phase 3).
