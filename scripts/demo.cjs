// Runs BookMyDoc on this computer, in demo mode, with one command:
//
//   npm run demo
//
// It installs the server's and client's packages the first time, starts a
// throwaway MongoDB (nothing to install; it's wiped when you stop), the API
// with the demo doctors and patients, LiveKit's media server for video
// visits, and the website, then opens the browser. Ctrl+C stops it all.
//
// Optional, in server/.env:
//   MONGODB_URI=...        use this database (e.g. MongoDB Atlas) instead of
//                          the throwaway one. Only the demo accounts in it are
//                          created and reset; nothing else is touched.
//   ANTHROPIC_API_KEY=...  switch on the AI lab report summaries, symptom
//                          checker and visit notes.
const fs = require("fs");
const os = require("os");
const path = require("path");
const net = require("net");
const { spawn, spawnSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const SERVER = path.join(ROOT, "server");
const CLIENT = path.join(ROOT, "client");
const BIN_DIR = path.join(ROOT, "e2e", ".bin");
const LIVEKIT_VERSION = "1.14.1";
const IS_WINDOWS = process.platform === "win32";
const LIVEKIT_BIN = path.join(BIN_DIR, IS_WINDOWS ? "livekit-server.exe" : "livekit-server");
const API_PORT = Number(process.env.DEMO_API_PORT || 5055);
const WEB_PORT = Number(process.env.DEMO_WEB_PORT || 5173);
const LIVEKIT_PORT = 7880;
const wantVideo = !process.argv.includes("--no-video");

// Settings from server/.env (the API reads the same file).
const serverEnv = (() => {
  const file = path.join(SERVER, ".env");
  if (!fs.existsSync(file)) return {};
  const out = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
  return out;
})();
const setting = (name) => process.env[name] || serverEnv[name] || "";

const say = (line) => console.log(`\x1b[32m›\x1b[0m ${line}`);
const warn = (line) => console.log(`\x1b[33m!\x1b[0m ${line}`);
const fail = (line) => {
  console.error(`\x1b[31m✗\x1b[0m ${line}`);
  process.exit(1);
};

const [major] = process.versions.node.split(".").map(Number);
if (major < 20) fail(`Node 20 or newer is needed (this is ${process.version}). Get it from https://nodejs.org.`);

// Installs on the first run, and again after a pull changes the packages.
const installIfMissing = (dir, name) => {
  const installed = path.join(dir, "node_modules", ".package-lock.json");
  const lock = path.join(dir, "package-lock.json");
  const fresh = fs.existsSync(installed) && fs.statSync(installed).mtimeMs >= fs.statSync(lock).mtimeMs;
  if (fresh) return;
  say(fs.existsSync(installed) ? `Updating the ${name}'s packages…` : `Installing the ${name}'s packages (first run only)…`);
  const result = spawnSync("npm ci --no-audit --no-fund", { cwd: dir, stdio: "inherit", shell: true });
  if (result.status !== 0) fail(`Couldn't install the ${name}'s packages. Check your internet connection and run npm run demo again.`);
};

const portFree = (port) =>
  new Promise((resolve) => {
    const probe = net.createServer();
    probe.once("error", () => resolve(false));
    probe.once("listening", () => probe.close(() => resolve(true)));
    probe.listen(port, "127.0.0.1");
  });

const waitFor = async (url, ms) => {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
};

const livekitAsset = () => {
  const arch = { x64: "amd64", arm64: "arm64" }[process.arch];
  const platform = { linux: "linux", darwin: "darwin", win32: "windows" }[process.platform];
  if (!arch || !platform || (platform === "windows" && arch !== "amd64")) return null;
  return `livekit_${LIVEKIT_VERSION}_${platform}_${arch}.${platform === "windows" ? "zip" : "tar.gz"}`;
};

// Downloads LiveKit's open-source media server once. Returns false (and the
// demo carries on without video) if that isn't possible.
const ensureLivekit = async () => {
  if (fs.existsSync(LIVEKIT_BIN)) return true;
  const asset = livekitAsset();
  if (!asset) {
    warn(`No LiveKit build for ${process.platform}/${process.arch}; video visits are off.`);
    return false;
  }
  say("Downloading LiveKit for video visits (first run only)…");
  try {
    const res = await fetch(`https://github.com/livekit/livekit/releases/download/v${LIVEKIT_VERSION}/${asset}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bookmydoc-lk-"));
    const archive = path.join(tmp, asset);
    fs.writeFileSync(archive, Buffer.from(await res.arrayBuffer()));
    const untar = spawnSync("tar", ["-xf", archive, "-C", tmp], { stdio: "inherit" });
    if (untar.status !== 0) throw new Error("couldn't unpack it");
    fs.mkdirSync(BIN_DIR, { recursive: true });
    fs.copyFileSync(path.join(tmp, path.basename(LIVEKIT_BIN)), LIVEKIT_BIN);
    fs.chmodSync(LIVEKIT_BIN, 0o755);
    fs.rmSync(tmp, { recursive: true, force: true });
    return true;
  } catch (error) {
    warn(`Couldn't download LiveKit (${error.message}); video visits are off.`);
    return false;
  }
};

const openBrowser = (url) => {
  const [cmd, args] = IS_WINDOWS
    ? ["cmd", ["/c", "start", "", url]]
    : process.platform === "darwin"
      ? ["open", [url]]
      : ["xdg-open", [url]];
  try {
    const opener = spawn(cmd, args, { stdio: "ignore", detached: true });
    opener.on("error", () => {});
    opener.unref();
  } catch {
    /* the URL is printed anyway */
  }
};

(async () => {
  installIfMissing(SERVER, "server");
  installIfMissing(CLIENT, "website");

  for (const [port, what] of [
    [API_PORT, "API"],
    [WEB_PORT, "website"],
    ...(wantVideo ? [[LIVEKIT_PORT, "LiveKit"]] : []),
  ]) {
    if (!(await portFree(port))) fail(`Port ${port} (for the ${what}) is in use. Stop whatever is using it, or an earlier npm run demo, and try again.`);
  }


  let db = null;
  let mongoUri = setting("MONGODB_URI");
  if (mongoUri) {
    say("Using the database from MONGODB_URI in server/.env.");
  } else {
    say("Starting a throwaway database…");
    const { MongoMemoryReplSet } = require(path.join(SERVER, "node_modules", "mongodb-memory-server"));
    try {
      db = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
    } catch (error) {
      fail(
        `Couldn't download MongoDB for the throwaway database (${String(error.message).split("\n")[0].trim()}).\n` +
          "  Either try again on another connection, or use your own database: add a line\n" +
          "    MONGODB_URI=<your MongoDB Atlas connection string>\n" +
          "  to server/.env and run npm run demo again."
      );
    }
    mongoUri = db.getUri("bookmydoc-demo");
  }
  const children = [];
  let stopping = false;
  const stop = async (code = 0) => {
    if (stopping) return;
    stopping = true;
    console.log("");
    say("Stopping…");
    for (const child of children) {
      try {
        // On Windows a shell-started child (the website) needs its whole
        // process tree stopped, or Vite keeps running.
        if (IS_WINDOWS && child.pid) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
        else child.kill();
      } catch {
        /* already gone */
      }
    }
    if (db) await db.stop().catch(() => {});
    process.exit(code);
  };
  process.on("SIGINT", () => stop(0));
  process.on("SIGTERM", () => stop(0));

  const run = (name, cmd, args, opts, { optional = false } = {}) => {
    let child;
    try {
      child = args
        ? spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], ...opts })
        : spawn(cmd, { stdio: ["ignore", "pipe", "pipe"], shell: true, ...opts });
    } catch (error) {
      // Windows throws right away (spawn UNKNOWN) when security software
      // refuses to run the program.
      if (optional) return null;
      throw error;
    }
    const prefix = `\x1b[2m[${name}]\x1b[0m `;
    const relay = (stream, out) =>
      stream.on("data", (chunk) =>
        chunk
          .toString()
          .split(/\r?\n/)
          .filter(Boolean)
          .forEach((line) => out.write(`${prefix}${line}\n`))
      );
    relay(child.stdout, process.stdout);
    relay(child.stderr, process.stderr);
    child.on("error", (error) => {
      if (optional) return;
      warn(`Couldn't start the ${name}: ${error.message}`);
      stop(1);
    });
    child.on("exit", (code) => {
      if (optional) return;
      if (!stopping) {
        warn(`The ${name} stopped (exit code ${code}).`);
        stop(1);
      }
    });
    children.push(child);
    return child;
  };

  let video = wantVideo && (await ensureLivekit());
  if (video) {
    say("Starting LiveKit…");
    const livekit = run(
      "livekit",
      LIVEKIT_BIN,
      ["--dev", "--bind", "127.0.0.1", "--node-ip", "127.0.0.1", "--port", String(LIVEKIT_PORT)],
      {},
      { optional: true }
    );
    // Security software (Windows Smart App Control, antivirus) can refuse
    // to run the media server. Then carry on without video.
    const started = livekit && await new Promise((resolve) => {
      livekit.once("error", () => resolve(false));
      livekit.once("exit", () => resolve(false));
      setTimeout(() => resolve(true), 2000);
    });
    if (!started) {
      video = false;
      warn(
        IS_WINDOWS
          ? "Windows blocked LiveKit's media server (Smart App Control or antivirus), so video visits are off. Everything else works."
          : "LiveKit's media server didn't start, so video visits are off. Everything else works."
      );
    }
  }

  say("Starting the API with the demo data…");
  run("api", process.execPath, ["server.js"], {
    cwd: SERVER,
    env: {
      ...process.env,
      NODE_ENV: "development",
      MONGODB_URI: mongoUri,
      JWT_SECRET: process.env.JWT_SECRET || "local-demo-secret",
      DEMO_MODE: "true",
      PORT: String(API_PORT),
      CLIENT_ORIGIN: `http://localhost:${WEB_PORT}`,
      ...(video
        ? { LIVEKIT_URL: `ws://localhost:${LIVEKIT_PORT}`, LIVEKIT_API_KEY: "devkey", LIVEKIT_API_SECRET: "secret" }
        : { LIVEKIT_URL: "", LIVEKIT_API_KEY: "", LIVEKIT_API_SECRET: "" }),
    },
  });
  if (!(await waitFor(`http://127.0.0.1:${API_PORT}/api/health`, 60000))) {
    warn("The API didn't start within a minute.");
    return stop(1);
  }

  say("Starting the website…");
  run("web", `npm run dev -- --port ${WEB_PORT} --strictPort`, null, {
    cwd: CLIENT,
    env: { ...process.env, VITE_BACKEND_URL: `http://localhost:${API_PORT}` },
  });
  const url = `http://localhost:${WEB_PORT}`;
  if (!(await waitFor(url, 60000))) {
    warn("The website didn't start within a minute.");
    return stop(1);
  }

  const ai = Boolean(setting("ANTHROPIC_API_KEY"));
  console.log(`
  \x1b[1mBookMyDoc is running at ${url}\x1b[0m

  Try as doctor / Try as patient   on the home page, no signup needed
  Video visit                      ${video ? "the demo doctor's 16:00 visit today is with the demo patient.\n                                   Open one side in a normal window and the other in a private window." : "off (LiveKit isn't running)"}
  Live chat                        same two windows: Messages in the sidebar
  AI features                      ${ai ? "on" : "off. Put ANTHROPIC_API_KEY=... in server/.env to switch them on"}

  ${db ? "Everything resets when you stop." : "Demo accounts reset each night at 03:00 UTC."} Ctrl+C to stop.
`);
  openBrowser(url);
})().catch((error) => fail(`Couldn't start the demo: ${error.message}`));
