# BookMyDoc

**Live demo:** coming soon. Click "Try as doctor" or "Try as patient" to look around without signing up.

A doctor appointment booking app. Doctors manage their schedule and patients; patients browse doctors and book, cancel or reschedule appointments.

- **client/**: React 18, Vite, Redux Toolkit, Tailwind
- **server/**: Node.js, Express, Mongoose (MongoDB)

## Try it on your computer

With [Node.js](https://nodejs.org) 20 or newer installed:

```bash
git clone https://github.com/shahzainshafique/BookMyDoc.git
cd BookMyDoc
npm run demo
```

The first run installs packages and downloads a throwaway MongoDB and LiveKit's media server, so it takes a few minutes; later runs start in seconds. It opens the app in your browser with the demo doctors, patients, appointments, lab reports and chats. Click "Try as doctor" or "Try as patient". For a video visit or a live chat, open the other side in a private window. Everything resets when you stop it with Ctrl+C. The AI features switch on if `server/.env` has an `ANTHROPIC_API_KEY`. `npm run demo:no-video` skips LiveKit.

If the MongoDB download fails (some networks block it), put your own database in `server/.env` as `MONGODB_URI=<your MongoDB Atlas connection string>` and run it again. Only the demo accounts in that database are created and reset.

## Requirements

- Node.js 22
- MongoDB running as a **replica set**. Booking, cancelling and rescheduling use transactions, which a standalone MongoDB does not support. MongoDB Atlas works out of the box.

## Setup

### Server

```bash
cd server
cp .env.example .env
```

Fill in `server/.env`:

| Variable | Needed | What it is |
| --- | --- | --- |
| `PORT` | yes | Port the API listens on. The client expects `9000`. |
| `MONGODB_URI` | yes | MongoDB connection string (replica set). |
| `JWT_SECRET` | yes | Long random string for signing logins, e.g. `openssl rand -hex 32`. The server won't start without it. |
| `CLIENT_ORIGIN` | in production | Comma-separated front-end URLs allowed by CORS. If unset, any origin is allowed outside production. The first one is also the link in appointment emails. |
| `ADMIN_SETUP_KEY` | to create the first admin | Send it as the `X-Admin-Setup-Key` header to `POST /api/admin/signup`. Remove it afterwards. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | in production | Mail server for verification codes and appointment emails. Outside production, emails are printed in the server log when these are unset. |

```bash
npm install
npm run dev     # restarts on changes
npm start       # plain start
```

On startup the server also updates database indexes left by older versions of the app.

### Client

`client/.env` points the app at the API:

```
VITE_BACKEND_URL=http://localhost:9000
```

```bash
cd client
npm install
npm run dev
```

## Demo mode

With `DEMO_MODE=true` in `server/.env`, the app runs as a public showcase:

- "Try the demo as a doctor" and "Try the demo as a patient" buttons on the landing and login pages sign straight into demo accounts, with no signup or email code.
- The server creates the demo data on first start: 8 doctors, 10 patients and their appointments, dated around today. Every day at 03:00 UTC it wipes and recreates the demo accounts, so visitors' changes don't pile up. Accounts that aren't demo accounts are never touched.
- `npm run seed` (in `server/`) resets the demo data on demand.

Leave `DEMO_MODE` unset anywhere else: the demo route then answers 404 and nothing is seeded.

## Deployment

- **API:** `render.yaml` describes the Render web service (root `server/`, health check `/api/health`).
- **Client:** deploy `client/` to Vercel; `client/vercel.json` sends every path to the app. Set `VITE_BACKEND_URL` to the API's URL, and set the API's `CLIENT_ORIGIN` to the client's URL.
- **Database:** a MongoDB Atlas cluster (it's a replica set, which booking needs). Uploaded photos are stored in the database too, so redeploys don't lose them.

## Architecture

```
React (Vite, Redux)  →  Express API  →  Mongoose  →  MongoDB (Atlas)
                          │
                          ├─ middleware/auth.js   token + role check on every protected route
                          ├─ controller/          one file per account type
                          ├─ lib/schedule.js      working hours, open slots, booking rules
                          ├─ config/fileStore.js  photos in MongoDB (GridFS)
                          └─ demo/                seed data and the nightly reset
```

- **Sign-in:** a login returns a signed token holding the account's id and role. Each protected route checks the token and the role, and takes "whose data" from the token, never from the URL or body, so one doctor or patient can't read or change another's records.
- **Appointments are stored twice,** on the doctor and on the patient, under a shared appointment id. Each side reads its own list in one query with no joins. Booking, cancelling and rescheduling update both copies in one transaction, so they can't drift apart; that's why MongoDB has to run as a replica set.
- **Scheduling:** doctors set weekly working hours (one range per day). Every booking, reschedule and walk-in appointment goes through one check (`lib/schedule.js`): the time must be an open 30-minute slot inside those hours, on a day that hasn't passed. The booking screens ask the server for a day's slots and only offer the open ones. Doctors who never set hours count as Mon–Fri 09:00–17:00.
- **Files:** profile photos go into MongoDB's GridFS and are served from `/api/files/<id>`, so they survive redeploys on hosts with temporary disks. Photos from older versions stay on disk under `uploads/` and keep working.
- **Startup repairs:** on connect, the server fixes database indexes left by older versions of the app (`config/fixIndexes.js`).
- **Tests:** the server suite runs against a real in-memory MongoDB replica set, including transactions, not mocks. CI runs it with the client's lint and build on every pull request.

## Tests and checks

```bash
cd server && npm test        # Jest + Supertest against an in-memory MongoDB replica set
cd client && npm run lint
cd client && npm test        # Vitest: calendar and statistics helpers
cd client && npm run build
cd e2e && npm ci && npx playwright install chromium && ./get-livekit.sh && npx playwright test
```

The browser tests (`e2e/`) start a fresh in-memory MongoDB and the API in demo mode, open the app in Chromium and walk the patient's book, reschedule and cancel flows and the doctor's dashboard, week calendar and statistics. They need the server's and client's `npm ci` done first. `get-livekit.sh` downloads LiveKit's open-source media server into `e2e/.bin`; the tests then start it on localhost and make a real two-person video call between two browsers with fake cameras. Without it, the video tests are skipped.

The server tests download a MongoDB binary on first run. To use one you already have, set `MONGOMS_SYSTEM_BINARY=/path/to/mongod`.

GitHub Actions (`.github/workflows/ci.yml`) runs all of these on every pull request and on pushes to `main`.

## How sign-in works

- **Doctors** sign up, then confirm their email with a 4-digit code before they can log in. Accounts created before verification existed are treated as verified.
- **Patients** sign up and log in directly. Doctors can also add walk-in patients, who get a guest record with no login.
- **Admins** exist on the server only (no admin screens yet).

Logins return a token that carries the account's role; every protected route checks both the token and the role, and doctors and patients can only act on their own data.

## Appointment emails

Booking, cancelling or moving an appointment emails both the patient and the doctor, worded by who made the change; a move gives the old and the new time. Walk-ins with no email address and demo accounts get no email: the server logs a line for each one instead. Emails go out after the change is saved, so a mail server problem never fails or undoes a booking.

## Lab reports

A patient can upload a lab report (a PDF, or a JPEG or PNG photo, up to 5 MB) from **Lab reports** in their sidebar. A doctor can see the reports of any patient they have an appointment with, and add one for that patient. Files are stored in MongoDB (GridFS) and served only to the patient and their doctors.

Each upload is read by Claude (model `claude-opus-5-6`, through `@anthropic-ai/sdk` on the server) into three things: a plain-language summary for the patient, a clinical summary for the doctor, and a table of every value with its unit, the reference range printed on the report, and a low, normal, high or abnormal flag. The page notes that the summary is written by AI and isn't medical advice. The file goes to the API directly as a PDF or image; there is no separate OCR step. If the model declines a request, the API retries it on a fallback model (`server-side-fallback-2026-07-01`, `fallbacks: "default"`).

Summaries are made in the background: the upload returns at once and the page checks back every few seconds. To keep a public demo's costs bounded, each call counts against three daily limits, all set in `.env`: per account (`AI_ACCOUNT_DAILY_LIMIT`, default 5), per IP address (`AI_IP_DAILY_LIMIT`, default 10) and for the whole app (`AI_DAILY_LIMIT`, default 50). Past a limit the report is kept and says to try again tomorrow. Behind a proxy (Render, Heroku), set `TRUST_PROXY=1` so the per-IP limit sees visitors' addresses.

Without `ANTHROPIC_API_KEY`, uploads still work and are marked as having no AI summary. The demo accounts come with three sample reports whose summaries were written in advance, so the feature can be shown without a key. Claude Opus 5.6 requires 30-day data retention on the Anthropic account; the demo holds only made-up data.

## Health timeline

**My health** shows a patient's visits and lab reports on one timeline: upcoming visits first, then everything else month by month, newest first. Counts at the top give visits seen, lab reports, and results flagged out of range, and chips narrow the list to visits or reports. Each report links to its full summary.

Doctors get the same view under **Patient records**, one patient at a time: their own visits with that patient and all of the patient's lab reports. Visits with other doctors stay private to the patient.

## Symptom checker

**Check symptoms** lets a patient describe what's wrong, with an optional age and how long it has been going on. The answer says how soon to see a doctor (emergency, today, in a few days, or a regular appointment), which specialty, what to watch for and what to ask, with a button that opens Find a doctor filtered to that specialty. "Not sure who to see?" on Find a doctor links here.

Safety comes first and doesn't depend on AI: the server checks the text for emergency signs (chest pain, stroke signs, serious breathing trouble, collapse or seizure, heavy bleeding, severe allergic reactions, overdose or poisoning, and thoughts of self-harm) and answers at once with "Get emergency help now", without calling the model or offering a booking. Signs the person says they don't have ("no chest pain") are ignored.

Everything else goes to Claude (`claude-opus-5-6`, structured output, refusal fallbacks on), which must pick a specialty from those the app's doctors actually have, plus General Practice. Calls count against the same daily limits as lab reports. Three worked examples on the page have answers stored in advance, so the demo works without an `ANTHROPIC_API_KEY`; without a key, other text gets a message saying the checker is off. Nothing the patient types is stored.

## Video visits

On the day of a visit, both the doctor and the patient get a **Join video visit** button: on the doctor's list for today, and on the patient's appointments. It opens a camera and microphone check, then the call: the other person large (or their shared screen), yourself small, with microphone, camera, screen share and leave controls. Leaving offers a way back in.

Calls run on [LiveKit](https://livekit.io), an open-source WebRTC media server. The API (`POST /api/visits/:appointmentId/join`) checks that the signed-in user is the doctor or patient on that appointment, that it isn't cancelled or completed, and that it is booked for today, then returns a two-hour token for that visit's room only. The LiveKit secret never reaches the browser, and the call code loads only when a visit is opened.

To switch it on, create a free project at [cloud.livekit.io](https://cloud.livekit.io) and set `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` on the server. Without them the button stays hidden. Because LiveKit is open source, the same app can later run on a self-hosted LiveKit server instead, by changing those three settings.

In the demo, the demo doctor's 16:00 visit today is with the demo patient. Open "Try as doctor" in one browser and "Try as patient" in another (or a private window) to join both sides of the same call. Someone who joins alone sees "Waiting for … to join" with that hint.

## Visit notes

During a video visit the doctor can choose **Take notes**. The patient is asked first ("Dr. … would like to take notes from this call"), and nothing is transcribed unless they allow it; either side can stop at any time. Each person's browser turns their own speech into text with the browser's built-in speech recognition (Chrome, Edge and Safari), only while their microphone is on, and sends the finished lines to the server. No audio is recorded or stored.

After the call, **Write up notes** opens the doctor's notes page: the transcript beside the notes (reason for visit, history, findings, assessment, plan, follow-up and a summary for the patient). **Draft with AI** has Claude (`claude-opus-5-6`, structured output, refusal fallbacks on) draft every part from the transcript, recording only what was said and marking anything it can't make out as "[unclear]". The doctor edits, saves a draft, or saves and shares. The patient then sees the summary, plan and follow-up under **Visit notes** on My health; the rest stays with the doctor. Drafts count against the same daily AI limits as lab reports, and without an `ANTHROPIC_API_KEY` the doctor writes the notes by hand. Doctors can also write notes for any past visit from Patient records.

The demo has a finished example: Alex Morgan's last visit with Dr. Sarah Mitchell, a follow-up on the blood count in the demo lab reports, with its transcript and shared notes.

## Live chat

**Messages** in the sidebar lists everyone the user has had an appointment with: a patient's doctors, or a doctor's patients. Either side can start a conversation. Messages arrive without reloading, the nav shows how many are unread, the sender sees "read" once the other person opens the conversation, and each side sees when the other is typing. Patients can also message a doctor from an appointment, and doctors from a patient's record.

Messages are sent and loaded over the REST API (`/api/chat`), which checks on every request that the two people have had a visit together. Live updates go over [Socket.IO](https://socket.io) on the same port as the API: each browser signs in to its own room with the same token as the API, and the server pushes new messages, read receipts and typing notices there. If the connection drops, the page catches up from the API when it reconnects. Sending is limited to 20 messages a minute per account, and messages are up to 2000 characters.

The demo has two threads with Dr. Sarah Mitchell: Alex Morgan asking about iron tablets, with an unread reply waiting for the patient, and Hannah Schmidt asking about a blood pressure reading, unread by the doctor.

## Project layout

```
server/
  app.js              Express app (routes, middleware, error handling)
  server.js           loads env, connects to MongoDB, starts the API and live updates
  config/             database connection and startup index fixes
  controller/         request handlers
  lib/                emails, lab report AI, AI usage limits, live updates
  middleware/auth.js  token and role checks
  models/             Mongoose schemas
  routes/             URL to handler mapping
  tests/              server test suite
client/src/
  Pages/              screens (auth, doctor dashboard, patient portal)
  Components/         shared and screen-specific components
  Hooks/              API calls (useAuthCall, useDocCall, usePatientCall)
  Features/           Redux slices
```

See [ROADMAP.md](ROADMAP.md) for what's done and what's next.
