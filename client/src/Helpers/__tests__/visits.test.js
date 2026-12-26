import { describe, expect, test } from "vitest";
import { greeting, splitVisits, specialtiesOf, visitDayKey } from "../visits";

const visit = (date, time, status = "pending", id = `${date}-${time}`) => ({
  appointmentId: id,
  appointmentDate: date ? `${date}T00:00:00.000Z` : date,
  appointmentTime: time,
  appointmentStatus: status,
});

describe("visitDayKey", () => {
  test("reads the stored day", () => {
    expect(visitDayKey("2026-12-28T00:00:00.000Z")).toBe("2026-12-28");
  });

  test("gives null for a missing or broken date instead of throwing", () => {
    expect(visitDayKey(undefined)).toBeNull();
    expect(visitDayKey("not a date")).toBeNull();
  });
});

describe("splitVisits", () => {
  const today = "2026-12-25";

  test("puts open visits from now on under upcoming, soonest first", () => {
    const { upcoming } = splitVisits(
      [visit("2026-12-30", "10:00"), visit("2026-12-25", "16:00"), visit("2026-12-26", "09:00", "rescheduled")],
      today,
      "12:00"
    );
    expect(upcoming.map((v) => v.appointmentId)).toEqual(["2026-12-25-16:00", "2026-12-26-09:00", "2026-12-30-10:00"]);
  });

  test("moves a visit earlier today to past once its time has gone", () => {
    const { upcoming, past } = splitVisits([visit("2026-12-25", "09:00")], today, "12:00");
    expect(upcoming).toEqual([]);
    expect(past).toHaveLength(1);
  });

  test("keeps finished and cancelled visits in past, newest first", () => {
    const { upcoming, past } = splitVisits(
      [visit("2026-12-20", "10:00", "completed"), visit("2026-12-28", "10:00", "cancelled"), visit("2026-12-22", "10:00", "completed")],
      today,
      "12:00"
    );
    expect(upcoming).toEqual([]);
    expect(past.map((v) => v.appointmentId)).toEqual(["2026-12-28-10:00", "2026-12-22-10:00", "2026-12-20-10:00"]);
  });

  test("files a visit with no date under past without crashing", () => {
    const { upcoming, past } = splitVisits([visit(undefined, "10:00")], today, "12:00");
    expect(upcoming).toEqual([]);
    expect(past).toHaveLength(1);
  });
});

describe("greeting", () => {
  test("follows the time of day", () => {
    expect(greeting(8)).toBe("Good morning");
    expect(greeting(13)).toBe("Good afternoon");
    expect(greeting(20)).toBe("Good evening");
  });
});

describe("specialtiesOf", () => {
  test("lists each specialty once, in order, skipping blanks", () => {
    expect(
      specialtiesOf([{ specialization: "Cardiology" }, { specialization: "" }, { specialization: "Dermatology" }, { specialization: "Cardiology" }, {}])
    ).toEqual(["Cardiology", "Dermatology"]);
  });
});

describe("canJoinToday", () => {
  test("an open visit booked for today can be joined, all day", async () => {
    const { canJoinToday } = await import("../visits");
    const appt = (day, status = "pending") => ({ appointmentDate: `${day}T00:00:00.000Z`, appointmentStatus: status });
    expect(canJoinToday(appt("2026-12-26"), "2026-12-26")).toBe(true);
    expect(canJoinToday(appt("2026-12-26", "rescheduled"), "2026-12-26")).toBe(true);
    expect(canJoinToday(appt("2026-12-27"), "2026-12-26")).toBe(false);
    expect(canJoinToday(appt("2026-12-26", "cancelled"), "2026-12-26")).toBe(false);
    expect(canJoinToday(appt("2026-12-26", "completed"), "2026-12-26")).toBe(false);
    expect(canJoinToday({}, "2026-12-26")).toBe(false);
  });
});
