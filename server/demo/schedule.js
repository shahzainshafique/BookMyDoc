const DAY_MS = 24 * 60 * 60 * 1000;

// Milliseconds from `now` until the next `hourUtc`:00 UTC (a full day when
// `now` is exactly on it).
const msUntilNextRun = (now, hourUtc) => {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hourUtc);
  const wait = next - now.getTime();
  return wait > 0 ? wait : wait + DAY_MS;
};

// Runs `resetFn` every day at `hourUtc`:00 UTC. A failed run is logged and
// the next one still happens. Timers don't keep the process alive.
const scheduleDailyReset = (resetFn, { hourUtc = 3, now = () => new Date(), log = console.log } = {}) => {
  let timer = null;
  let stopped = false;

  const arm = () => {
    if (stopped) return;
    timer = setTimeout(run, msUntilNextRun(now(), hourUtc));
    if (timer.unref) timer.unref();
  };

  const run = () => {
    arm();
    Promise.resolve()
      .then(resetFn)
      .then((counts) => log("Demo data reset:", counts))
      .catch((error) => log("Demo reset failed:", error));
  };

  arm();
  return {
    stop() {
      stopped = true;
      clearTimeout(timer);
    },
  };
};

module.exports = { msUntilNextRun, scheduleDailyReset };
