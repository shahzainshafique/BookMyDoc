require("dotenv").config();

const http = require("http");
const { connectDb } = require("./config/connectDb");

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is not set. Add it to server/.env before starting.");
  process.exit(1);
}

const app = require("./app");
const realtime = require("./lib/realtime");
const { pairFor } = require("./controller/chat.controller");
const { startDemoMode } = require("./demo/startup");

//mongoDB connection
connectDb().then((connected) => {
  if (!connected) return;
  startDemoMode().catch((error) => console.error("Could not start demo mode:", error));
});

// Express and the live chat updates (Socket.IO) share one port.
const server = http.createServer(app);
realtime.attach(server, {
  origins: (process.env.CLIENT_ORIGIN || "").split(",").map((o) => o.trim()).filter(Boolean),
  canReach: (user, toId) => pairFor(user, toId),
});
server.listen(process.env.PORT, () => console.log(`App listening on ${process.env.PORT}!`));
