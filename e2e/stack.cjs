// Starts what the browser tests run against: a fresh in-memory MongoDB
// replica set and the real API in demo mode, which seeds the demo data.
// If get-livekit.sh has downloaded LiveKit, a local LiveKit server in dev
// mode too, for the video visit tests.
// Playwright starts this before the tests and stops it after.
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const serverDir = path.join(__dirname, "..", "server");
const { MongoMemoryReplSet } = require(path.join(serverDir, "node_modules", "mongodb-memory-server"));

const API_PORT = process.env.E2E_API_PORT || "5055";
const LIVEKIT_BIN = path.join(__dirname, ".bin", "livekit-server");
const LIVEKIT_PORT = "7880";

(async () => {
  const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });

  let livekit = null;
  let video = {};
  if (fs.existsSync(LIVEKIT_BIN)) {
    livekit = spawn(LIVEKIT_BIN, ["--dev", "--bind", "127.0.0.1", "--node-ip", "127.0.0.1", "--port", LIVEKIT_PORT], {
      stdio: "ignore",
    });
    video = {
      LIVEKIT_URL: `ws://127.0.0.1:${LIVEKIT_PORT}`,
      LIVEKIT_API_KEY: "devkey",
      LIVEKIT_API_SECRET: "secret",
    };
  }

  const api = spawn(process.execPath, ["server.js"], {
    cwd: serverDir,
    stdio: "inherit",
    env: {
      ...process.env,
      MONGODB_URI: replSet.getUri("bookmydoc-e2e"),
      JWT_SECRET: "e2e-secret",
      DEMO_MODE: "true",
      PORT: API_PORT,
      ...video,
    },
  });

  const stop = async () => {
    api.kill();
    livekit?.kill();
    await replSet.stop();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  api.on("exit", async (code) => {
    livekit?.kill();
    await replSet.stop();
    process.exit(code ?? 1);
  });
})().catch((error) => {
  console.error("Couldn't start the test stack:", error);
  process.exit(1);
});
