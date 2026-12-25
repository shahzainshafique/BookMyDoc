// Starts what the browser tests run against: a fresh in-memory MongoDB
// replica set and the real API in demo mode, which seeds the demo data.
// Playwright starts this before the tests and stops it after.
const path = require("path");
const { spawn } = require("child_process");

const serverDir = path.join(__dirname, "..", "server");
const { MongoMemoryReplSet } = require(path.join(serverDir, "node_modules", "mongodb-memory-server"));

const API_PORT = process.env.E2E_API_PORT || "5055";

(async () => {
  const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
  const api = spawn(process.execPath, ["server.js"], {
    cwd: serverDir,
    stdio: "inherit",
    env: {
      ...process.env,
      MONGODB_URI: replSet.getUri("bookmydoc-e2e"),
      JWT_SECRET: "e2e-secret",
      DEMO_MODE: "true",
      PORT: API_PORT,
    },
  });

  const stop = async () => {
    api.kill();
    await replSet.stop();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  api.on("exit", async (code) => {
    await replSet.stop();
    process.exit(code ?? 1);
  });
})().catch((error) => {
  console.error("Couldn't start the test stack:", error);
  process.exit(1);
});
