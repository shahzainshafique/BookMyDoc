require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const { connectDb } = require("./config/connectDb");

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is not set. Add it to server/.env before starting.");
  process.exit(1);
}

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "100kb" }));

// Restrict browsers to the configured front-end origin(s), e.g.
// CLIENT_ORIGIN=http://localhost:5173,https://app.example.com
const allowedOrigins = (process.env.CLIENT_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(
  cors(
    allowedOrigins.length
      ? { origin: allowedOrigins }
      : { origin: process.env.NODE_ENV === "production" ? false : true }
  )
);

// Serve static files (images) from the 'uploads' folder
app.use(
  "/uploads",
  express.static(path.join(__dirname, "uploads"), {
    dotfiles: "deny",
    index: false,
    setHeaders: (res) => res.setHeader("X-Content-Type-Options", "nosniff"),
  })
);

//api routes
app.use("/api/doctor", require("./routes/doctor.route"));
app.use("/api/patient", require("./routes/patient.route"));
app.use("/api/admin", require("./routes/admin.route"));
app.use("/api/otp", require("./routes/otp.route"));

// Unknown routes and wrong HTTP methods.
app.use((req, res) => res.status(404).send({ error: "Not found" }));

// Malformed JSON and other unhandled errors: no stack traces to clients.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).send({ error: "Malformed JSON body" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).send({ error: "Request body too large" });
  }
  console.error(err);
  return res.status(500).send({ error: "Internal Server Error" });
});

//mongoDB connection
connectDb();
app.listen(process.env.PORT, () => console.log(`App listening on ${process.env.PORT}!`));
