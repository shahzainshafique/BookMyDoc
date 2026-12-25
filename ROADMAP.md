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

## Next

1. **Doctor availability slots.** Doctors set their working days and hours (the signup form already asks, but the values are thrown away). Patients can then only book open slots instead of typing any time.
2. **Patient side polish.** Same treatment the doctor screens got: check booking, cancel and reschedule end to end, show errors clearly, and add the patient flows to the browser checks.
3. **Appointment emails.** Confirmation, cancellation and reschedule emails, using the SMTP settings already in place for verification codes.
4. **Doctor sidebar links.** Calendar, Statistics and Chat in the sidebar lead nowhere. Build them or remove them.
5. **Admin dashboard.** Admin accounts exist on the server only. A basic screen to list and manage doctors and patients.
6. **Deployment.** Hosting for the API and client, production env values, and a MongoDB Atlas replica set.

## Smaller known issues

- The public site header shows a stock avatar loaded from images.unsplash.com; it should be bundled with the app or removed.
- `server/uploads/` still holds one test photo committed early on. It's kept because a local database may point at it; delete it once nothing does.
- Cancelling an appointment shows the patient a cancellation fee ($10 to $50), but nothing charges it. Either drop the fee or add payments.
