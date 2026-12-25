import { describe, expect, test } from "vitest";
import {
  addDays,
  dayKeyOf,
  hourRange,
  minutesOf,
  nextUp,
  startOfWeek,
  statusKind,
  weekDays,
} from "../week";

describe("week helpers", () => {
  test("a week starts on Monday, also when today is Sunday", () => {
    expect(startOfWeek("2026-12-25")).toBe("2026-12-21");
    expect(startOfWeek("2026-12-27")).toBe("2026-12-21");
    expect(startOfWeek("2026-12-21")).toBe("2026-12-21");
  });

  test("adds days across months and years", () => {
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
    expect(addDays("2027-01-04", -7)).toBe("2026-12-28");
  });

  test("lists the seven days of a week", () => {
    expect(weekDays("2026-12-28")).toEqual([
      "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31",
      "2027-01-01", "2027-01-02", "2027-01-03",
    ]);
  });

  test("reads the booked day of a stored date", () => {
    expect(dayKeyOf("2026-12-25T00:00:00.000Z")).toBe("2026-12-25");
  });

  test("turns a time into minutes after midnight", () => {
    expect(minutesOf("09:30")).toBe(570);
  });

  test("groups statuses into booked, seen and cancelled", () => {
    expect(statusKind("pending")).toBe("booked");
    expect(statusKind("rescheduled")).toBe("booked");
    expect(statusKind("completed")).toBe("seen");
    expect(statusKind("cancelled")).toBe("cancelled");
  });

  test("the calendar spans the earliest start to the latest end, in whole hours", () => {
    expect(
      hourRange([
        { dayOfWeek: "Monday", startTime: "09:30", endTime: "13:00" },
        { dayOfWeek: "Tuesday", startTime: "11:00", endTime: "17:30" },
      ])
    ).toEqual([9, 18]);
  });

  test("the calendar falls back to 09:00 to 17:00 without hours", () => {
    expect(hourRange([])).toEqual([9, 17]);
    expect(hourRange(undefined)).toEqual([9, 17]);
  });

  test("the calendar still shows appointments outside working hours", () => {
    expect(
      hourRange([{ dayOfWeek: "Monday", startTime: "09:00", endTime: "17:00" }], ["07:30", "18:00"])
    ).toEqual([7, 19]);
  });

  test("the next patient is the first booked visit that hasn't started", () => {
    const list = [
      { appointmentTime: "09:30", appointmentStatus: "completed" },
      { appointmentTime: "10:00", appointmentStatus: "pending" },
      { appointmentTime: "11:00", appointmentStatus: "cancelled" },
      { appointmentTime: "14:00", appointmentStatus: "pending" },
    ];
    expect(nextUp(list, 600)?.appointmentTime).toBe("10:00");
    expect(nextUp(list, 601)?.appointmentTime).toBe("14:00");
    expect(nextUp(list, 900)).toBeNull();
  });
});

describe("bad times", () => {
  test("hour range ignores missing or broken times", () => {
    expect(hourRange([{ dayOfWeek: "Monday", startTime: "09:00", endTime: "17:00" }], [undefined, "oops"])).toEqual([9, 17]);
  });

  test("the next patient skips visits without a time", () => {
    expect(nextUp([{ appointmentStatus: "pending" }, { appointmentTime: "11:00", appointmentStatus: "pending" }], 600)?.appointmentTime).toBe("11:00");
  });
});
