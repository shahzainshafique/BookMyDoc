import { describe, expect, test } from "vitest";
import { eventDayKey, splitTimeline, groupByMonth, onlyType, recordCounts } from "../timeline";

const visit = (day, time, status = "pending", id = `${day}-${time}`) => ({
  type: "visit", id, date: `${day}T00:00:00.000Z`, time, status,
});
const report = (iso, extra = {}) => ({ type: "report", id: iso, date: iso, status: "ready", outOfRange: 0, total: 3, ...extra });

describe("eventDayKey", () => {
  test("a visit is the booked calendar day; a report is the local day it was added", () => {
    expect(eventDayKey(visit("2026-12-20", "09:00"))).toBe("2026-12-20");
    const local = new Date(2026, 11, 3, 23, 30);
    expect(eventDayKey(report(local.toISOString()))).toBe("2026-12-03");
  });
});

describe("splitTimeline", () => {
  const events = [
    visit("2027-01-04", "09:00"),
    visit("2026-12-28", "16:00"),
    visit("2026-12-26", "15:00"),
    visit("2026-12-26", "08:00"),
    visit("2026-12-30", "10:00", "cancelled"),
    report(new Date(2026, 11, 26, 9, 0).toISOString()),
    visit("2026-12-12", "10:00", "completed"),
  ];

  test("open visits from now on are upcoming, soonest first", () => {
    const { upcoming } = splitTimeline(events, "2026-12-26", "12:00");
    expect(upcoming.map((e) => e.id)).toEqual(["2026-12-26-15:00", "2026-12-28-16:00", "2027-01-04-09:00"]);
  });

  test("everything else is history, newest first, a report after a same-day visit it came later than", () => {
    const { history } = splitTimeline(events, "2026-12-26", "12:00");
    expect(history.map((e) => e.type === "report" ? "report" : e.id)).toEqual([
      "2026-12-30-10:00",
      "report",
      "2026-12-26-08:00",
      "2026-12-12-10:00",
    ]);
  });
});

describe("groupByMonth", () => {
  test("keeps order and labels each month", () => {
    const groups = groupByMonth([visit("2026-12-20", "09:00"), visit("2026-12-02", "09:00"), visit("2026-11-30", "09:00")], "en-GB");
    expect(groups.map((g) => [g.key, g.label, g.events.length])).toEqual([
      ["2026-12", "December 2026", 2],
      ["2026-11", "November 2026", 1],
    ]);
  });
});

describe("onlyType", () => {
  test("filters to visits or reports, or keeps everything", () => {
    const list = [visit("2026-12-20", "09:00"), report("2026-12-01T10:00:00Z")];
    expect(onlyType(list, "all")).toHaveLength(2);
    expect(onlyType(list, "visit").map((e) => e.type)).toEqual(["visit"]);
    expect(onlyType(list, "report").map((e) => e.type)).toEqual(["report"]);
  });
});

describe("recordCounts", () => {
  test("counts finished visits, reports and results out of range", () => {
    const list = [
      visit("2026-12-20", "09:00", "completed"),
      visit("2026-12-21", "09:00", "cancelled"),
      visit("2027-01-21", "09:00"),
      report("2026-12-01T10:00:00Z", { outOfRange: 2 }),
      report("2026-12-02T10:00:00Z", { outOfRange: 1 }),
    ];
    expect(recordCounts(list)).toEqual({ visits: 1, reports: 2, outOfRange: 3 });
  });
});
