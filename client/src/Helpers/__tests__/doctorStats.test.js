import { describe, expect, test } from "vitest";
import { busiestHours, statusBreakdown, visitsPerWeekday, weeklyTrend } from "../doctorStats";

const appt = (date, time, status = "completed") => ({
  appointmentDate: `${date}T00:00:00.000Z`,
  appointmentTime: time,
  appointmentStatus: status,
});

const list = [
  appt("2026-12-21", "09:00"),
  appt("2026-12-21", "09:30"),
  appt("2026-12-22", "13:00", "cancelled"),
  appt("2026-12-25", "09:00", "pending"),
  appt("2026-12-14", "15:00"),
  appt("2026-10-01", "10:00"),
];

describe("doctor statistics", () => {
  test("counts visits per weekday, Monday first, leaving out cancelled ones", () => {
    expect(visitsPerWeekday(list)).toEqual([
      { label: "Mon", count: 3 },
      { label: "Tue", count: 0 },
      { label: "Wed", count: 0 },
      { label: "Thu", count: 1 },
      { label: "Fri", count: 1 },
      { label: "Sat", count: 0 },
      { label: "Sun", count: 0 },
    ]);
  });

  test("counts visits in each of the last weeks, oldest first, this week last", () => {
    const trend = weeklyTrend(list, "2026-12-25", 3);
    expect(trend).toEqual([
      { weekStart: "2026-12-07", count: 0 },
      { weekStart: "2026-12-14", count: 1 },
      { weekStart: "2026-12-21", count: 3 },
    ]);
  });

  test("splits appointments into booked, seen and cancelled", () => {
    expect(statusBreakdown(list)).toEqual({ booked: 1, seen: 4, cancelled: 1 });
  });

  test("counts visits by starting hour, busiest hours keep clock order", () => {
    expect(busiestHours(list)).toEqual([
      { hour: 9, count: 3 },
      { hour: 10, count: 1 },
      { hour: 15, count: 1 },
    ]);
  });
});

test("busiest hours leave out visits without a time", () => {
  expect(busiestHours([{ appointmentDate: "2026-12-21T00:00:00.000Z", appointmentStatus: "completed" }])).toEqual([]);
});
