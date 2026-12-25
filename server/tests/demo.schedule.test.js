const { msUntilNextRun, scheduleDailyReset } = require("../demo/schedule");

const HOUR = 3600 * 1000;

describe("msUntilNextRun", () => {
  test("counts down to the next run hour", () => {
    expect(msUntilNextRun(new Date("2027-03-10T02:59:00Z"), 3)).toBe(60 * 1000);
  });
  test("exactly at the run hour waits a full day", () => {
    expect(msUntilNextRun(new Date("2027-03-10T03:00:00Z"), 3)).toBe(24 * HOUR);
  });
  test("after the run hour waits until tomorrow", () => {
    expect(msUntilNextRun(new Date("2027-03-10T04:00:00Z"), 3)).toBe(23 * HOUR);
  });
});

describe("scheduleDailyReset", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2027-03-10T02:00:00Z"));
  });
  afterEach(() => jest.useRealTimers());

  const flush = () => Promise.resolve().then(() => Promise.resolve());

  test("runs at the next boundary and every 24 hours after", async () => {
    const reset = jest.fn().mockResolvedValue({});
    const s = scheduleDailyReset(reset, { hourUtc: 3, log: () => {} });
    jest.advanceTimersByTime(HOUR - 1);
    expect(reset).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    await flush();
    expect(reset).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(24 * HOUR);
    await flush();
    expect(reset).toHaveBeenCalledTimes(2);
    s.stop();
  });

  test("keeps going after a failed reset", async () => {
    const reset = jest.fn().mockRejectedValue(new Error("db down"));
    const log = jest.fn();
    const s = scheduleDailyReset(reset, { hourUtc: 3, log });
    jest.advanceTimersByTime(HOUR);
    await flush();
    jest.advanceTimersByTime(24 * HOUR);
    await flush();
    expect(reset).toHaveBeenCalledTimes(2);
    expect(log).toHaveBeenCalled();
    s.stop();
  });

  test("stop() prevents further runs", async () => {
    const reset = jest.fn().mockResolvedValue({});
    const s = scheduleDailyReset(reset, { hourUtc: 3, log: () => {} });
    s.stop();
    jest.advanceTimersByTime(48 * HOUR);
    await flush();
    expect(reset).not.toHaveBeenCalled();
  });
});

describe("startDemoMode", () => {
  const { startDemoMode } = require("../demo/startup");
  const deps = () => ({
    reset: jest.fn().mockResolvedValue({ doctors: 8, patients: 10, appointments: 40 }),
    schedule: jest.fn().mockReturnValue({ stop() {} }),
    hasDemoData: jest.fn(),
    log: () => {},
  });

  test("does nothing without DEMO_MODE", async () => {
    const d = deps();
    expect(await startDemoMode({ env: {}, ...d })).toBeNull();
    expect(d.reset).not.toHaveBeenCalled();
    expect(d.schedule).not.toHaveBeenCalled();
  });

  test("seeds when there is no demo data, then schedules", async () => {
    const d = deps();
    d.hasDemoData.mockResolvedValue(false);
    expect(await startDemoMode({ env: { DEMO_MODE: "true" }, ...d })).not.toBeNull();
    expect(d.reset).toHaveBeenCalledTimes(1);
    expect(d.schedule).toHaveBeenCalledWith(d.reset, expect.anything());
  });

  test("doesn't reseed existing demo data on restart", async () => {
    const d = deps();
    d.hasDemoData.mockResolvedValue(true);
    await startDemoMode({ env: { DEMO_MODE: "true" }, ...d });
    expect(d.reset).not.toHaveBeenCalled();
    expect(d.schedule).toHaveBeenCalledTimes(1);
  });
});
