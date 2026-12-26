# Roadmap

What's been done and what's next, most important first. Update this as items land.

## Done

- **Security**: role-based tokens and ownership checks, admin signup locked, field whitelists, no password hashes in responses, hardened OTP codes, safe uploads, CORS and error handling (#2).
- **Client lint**: zero lint errors; fixed the broken OTP submit and stale appointment buttons (#3).
- **Server tests and CI**: Jest suite against a real in-memory MongoDB, GitHub Actions for server tests and client lint and build (#4).
- **Doctor signup bug**: only one doctor without appointments could exist; fixed, and old databases are repaired on startup (#4, #5).
- **Doctor screens**: today's appointments, real dashboard stats, a working profile page (#4).
- **Email verification**: doctors must confirm their email before logging in; signup now actually reaches the code screen, with resend and paste support.
- **Housekeeping**: project README, unused root package removed, uploads ignored by git, `PORT` example matches the client.

- **Showcase foundation (Phase 1):** one-click demo logins, realistic demo data reset nightly, photos stored in the database, deploy config, architecture write-up. Deploying it is waiting on hosting accounts.

The full plan is in [docs/superpowers/specs/2026-12-25-showcase-roadmap-design.md](docs/superpowers/specs/2026-12-25-showcase-roadmap-design.md).

## Next

**Phase 1, last step:** deploy (Render, Vercel, MongoDB Atlas) once the accounts exist, and put the live link in the README.

**Phase 2: basics**

1. **Working hours and open-slot booking.** Done. Doctors set weekly hours at signup and on their profile; patients and doctors pick from open 30-minute slots; the server rejects bookings outside hours, in the past or double-booked.
2. **Patient side polish.** Done. Booking, cancelling and rescheduling are checked end to end by browser tests in CI, errors are clear, the uncharged cancellation fee is gone, and the patient pages share the forest and coral design.
3. **Doctor sidebar.** Done. The doctor side has a new forest and coral design, a week calendar and a statistics page with charts. Chat stays hidden until Phase 3.
4. **Appointment emails.** Done. Confirmation, cancellation and reschedule emails to both sides (logged, not sent, for demo accounts).

**Phase 3: advanced, each with its own short design first**

1. **Lab reports with AI summaries.** Done. Patients and their doctors upload a PDF or photo; Claude writes a plain summary, a clinical summary and a flagged results table, within daily cost limits. Live summaries need an `ANTHROPIC_API_KEY`.
2. **Patient health timeline.** Done. Patients see visits and lab reports on one timeline under My health; doctors see each patient's record under Patient records.
3. **AI symptom checker.** Done. Suggests a specialty and how soon, links straight to booking, and answers emergency signs with a fixed safety check before any AI call.
4. **Video visits.** Done. LiveKit calls between the doctor and patient on the day of a visit, with a camera check, screen sharing and a seeded demo visit both demo accounts can join.
5. **AI visit notes.** Done. With the patient's agreement, both sides of a video visit are transcribed in their browsers; Claude drafts notes from the transcript for the doctor to edit and share, and the patient sees the summary, plan and follow-up.
6. **Live chat.** Done. Doctors and patients who have had a visit together can message each other. Messages arrive live over Socket.IO, with unread counts in the nav, read receipts and a typing indicator.

## Smaller known issues

- The landing page's embedded template scripts log "already declared" errors in development (React runs them twice). They should be replaced with React code.
- The public site header shows a stock avatar loaded from images.unsplash.com; it should be bundled with the app or removed.
- `server/uploads/` still holds one test photo committed early on. It's kept because a local database may point at it; delete it once nothing does.
