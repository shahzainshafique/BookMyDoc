import { describe, expect, test } from "vitest";
import { dayLabel, groupByDay, lastReadMine, mergeMessages, timeOf } from "../chat";

const at = (iso, extra = {}) => ({ _id: iso, createdAt: iso, from: "patient", text: iso, readAt: null, ...extra });

describe("chat helpers", () => {
  test("labels days relative to today, in local time", () => {
    const now = new Date(2026, 11, 26, 15, 0);
    expect(dayLabel(new Date(2026, 11, 26, 9, 0), now)).toBe("Today");
    expect(dayLabel(new Date(2026, 11, 25, 23, 0), now)).toBe("Yesterday");
    expect(dayLabel(new Date(2026, 11, 21, 9, 0), now)).toBe("Monday, 21 December");
    expect(dayLabel(new Date(2025, 11, 21, 9, 0), now)).toBe("Sunday, 21 December 2025");
  });

  test("groups messages by local day, keeping their order", () => {
    const now = new Date(2026, 11, 26, 15, 0);
    const msgs = [
      at(new Date(2026, 11, 25, 10, 0).toISOString()),
      at(new Date(2026, 11, 26, 9, 0).toISOString()),
      at(new Date(2026, 11, 26, 9, 5).toISOString()),
    ];
    const groups = groupByDay(msgs, now);
    expect(groups.map((g) => [g.label, g.messages.length])).toEqual([["Yesterday", 1], ["Today", 2]]);
  });

  test("shows the time as HH:MM", () => {
    expect(timeOf(new Date(2026, 0, 1, 7, 5).toISOString())).toBe("07:05");
  });

  test("finds my last message the other side has read", () => {
    const msgs = [
      at("1", { from: "doctor", readAt: "x" }),
      at("2", { from: "doctor", readAt: "x" }),
      at("3", { from: "patient" }),
      at("4", { from: "doctor", readAt: null }),
    ];
    expect(lastReadMine(msgs, "doctor")).toBe("2");
    expect(lastReadMine(msgs, "patient")).toBeNull();
  });

  test("merges new messages in by id and time, without duplicates", () => {
    const a = at("2026-01-01T10:00:00.000Z");
    const b = at("2026-01-01T11:00:00.000Z");
    const c = at("2026-01-01T10:30:00.000Z");
    expect(mergeMessages([a, b], [c, b]).map((m) => m._id)).toEqual([a._id, c._id, b._id]);
    expect(mergeMessages([a], [{ ...a, readAt: "now" }])[0].readAt).toBe("now");
  });
});
