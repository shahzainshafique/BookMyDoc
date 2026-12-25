# BookMyDoc

A doctor appointment booking app. Doctors manage their schedule and patients; patients browse doctors and book, cancel or reschedule appointments.

- **client/**: React 18, Vite, Redux Toolkit, Tailwind
- **server/**: Node.js, Express, Mongoose (MongoDB)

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
| `CLIENT_ORIGIN` | in production | Comma-separated front-end URLs allowed by CORS. If unset, any origin is allowed outside production. |
| `ADMIN_SETUP_KEY` | to create the first admin | Send it as the `X-Admin-Setup-Key` header to `POST /api/admin/signup`. Remove it afterwards. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | in production | Mail server for verification codes. Outside production, codes are printed in the server log when these are unset. |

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

## Tests and checks

```bash
cd server && npm test        # Jest + Supertest against an in-memory MongoDB replica set
cd client && npm run lint
cd client && npm run build
```

The server tests download a MongoDB binary on first run. To use one you already have, set `MONGOMS_SYSTEM_BINARY=/path/to/mongod`.

GitHub Actions (`.github/workflows/ci.yml`) runs all three on every pull request and on pushes to `main`.

## How sign-in works

- **Doctors** sign up, then confirm their email with a 4-digit code before they can log in. Accounts created before verification existed are treated as verified.
- **Patients** sign up and log in directly. Doctors can also add walk-in patients, who get a guest record with no login.
- **Admins** exist on the server only (no admin screens yet).

Logins return a token that carries the account's role; every protected route checks both the token and the role, and doctors and patients can only act on their own data.

## Project layout

```
server/
  app.js              Express app (routes, middleware, error handling)
  server.js           loads env, connects to MongoDB, starts listening
  config/             database connection and startup index fixes
  controller/         request handlers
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
