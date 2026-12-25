const {
  DEFAULT_HOURS,
  parseDayKey,
  validateHours,
  hoursFor,
  daySlots,
  checkBookable,
} = require("../lib/schedule");

// 2027-03-08 is a Monday, 2027-03-07 a Sunday.
const NOW = new Date("2027-03-08T06:00:00Z");
const appt = (overrides = {}) => ({
  appointmentId: "a1",
  appointmentDate: new Date("2027-03-08T00:00:00Z"),
  appointmentTime: "10:00",
  appointmentStatus: "pending",
  ...overrides,
});

describe("parseDayKey", () => {
  test("parses a real date as UTC midnight", () => {
    expect(parseDayKey("2027-03-08").toISOString()).toBe("2027-03-08T00:00:00.000Z");
  });
  test.each(["2027-02-30", "tomorrow", "2027-3-8", "", undefined, 20270308])("rejects %p", (v) => {
    expect(parseDayKey(v)).toBeNull();
  });
});

describe("daySlots", () => {
  test("a doctor with no hours set gets Mon-Fri 09:00-17:00", () => {
    expect(hoursFor({ availableSlots: [] })).toEqual(DEFAULT_HOURS);
    const slots = daySlots({ availableSlots: [], appointments: [] }, "2027-03-08");
    expect(slots).toHaveLength(16);
    expect(slots[0]).toEqual({ time: "09:00", available: true });
    expect(slots[15].time).toBe("16:30");
    expect(daySlots({ availableSlots: [], appointments: [] }, "2027-03-07")).toEqual([]);
  });

  test("uses the doctor's own hours", () => {
    const doctor = { availableSlots: [{ dayOfWeek: "Sunday", startTime: "10:00", endTime: "11:30" }], appointments: [] };
    expect(daySlots(doctor, "2027-03-07").map((s) => s.time)).toEqual(["10:00", "10:30", "11:00"]);
    expect(daySlots(doctor, "2027-03-08")).toEqual([]);
  });

  test("a booked time is taken and a cancelled one is free", () => {
    const doctor = { availableSlots: [], appointments: [appt(), appt({ appointmentId: "a2", appointmentTime: "11:00", appointmentStatus: "cancelled" })] };
    const byTime = Object.fromEntries(daySlots(doctor, "2027-03-08").map((s) => [s.time, s.available]));
    expect(byTime["10:00"]).toBe(false);
    expect(byTime["11:00"]).toBe(true);
  });

  test("ignoreAppointmentId frees that appointment's own slot", () => {
    const doctor = { availableSlots: [], appointments: [appt()] };
    const slot = daySlots(doctor, "2027-03-08", { ignoreAppointmentId: "a1" }).find((s) => s.time === "10:00");
    expect(slot.available).toBe(true);
  });
});

describe("checkBookable", () => {
  const doctor = { availableSlots: [], appointments: [appt()] };
  const check = (day, time, opts = {}) => checkBookable(doctor, day, time, { now: NOW, ...opts });

  test("allows a free slot", () => expect(check("2027-03-08", "10:30")).toBeNull());
  test("rejects outside hours", () => expect(check("2027-03-08", "08:30")).toBe("Pick a time within the doctor's working hours"));
  test("rejects a non-working day", () => expect(check("2027-03-14", "10:00")).toBe("Pick a time within the doctor's working hours"));
  test("allows today for someone west of UTC whose day is behind the server's", () => {
    // 01:00 UTC on Mar 9 is still Mar 8 in UTC-8.
    const lateNow = new Date("2027-03-09T01:00:00Z");
    expect(checkBookable(doctor, "2027-03-08", "10:30", { now: lateNow })).toBeNull();
    expect(checkBookable(doctor, "2027-03-07", "10:30", { now: lateNow })).toBe("That date has already passed");
  });
  test("rejects the past", () => expect(check("2027-03-05", "10:00")).toBe("That date has already passed"));
  test("rejects a taken slot", () => expect(check("2027-03-08", "10:00")).toBe("That time is already booked"));
  test("allows rescheduling into its own slot", () => expect(check("2027-03-08", "10:00", { ignoreAppointmentId: "a1" })).toBeNull());
  test.each([["2027-02-30", "10:00"], ["2027-03-08", "9:15"], ["2027-03-08", "10:15"], [null, "10:00"]])(
    "rejects invalid input %p %p",
    (d, t) => expect(check(d, t)).toBe("Invalid date or time")
  );
});

describe("validateHours", () => {
  test("accepts and returns a valid week", () => {
    const week = [
      { dayOfWeek: "Monday", startTime: "09:00", endTime: "17:00" },
      { dayOfWeek: "Saturday", startTime: "10:00", endTime: "13:30" },
    ];
    expect(validateHours(week)).toEqual({ slots: week });
  });
  test.each([
    ["not an array", "Mon"],
    ["an empty week", []],
    ["end before start", [{ dayOfWeek: "Monday", startTime: "17:00", endTime: "09:00" }]],
    ["equal times", [{ dayOfWeek: "Monday", startTime: "09:00", endTime: "09:00" }]],
    ["duplicate day", [{ dayOfWeek: "Monday", startTime: "09:00", endTime: "12:00" }, { dayOfWeek: "Monday", startTime: "13:00", endTime: "17:00" }]],
    ["unknown day", [{ dayOfWeek: "Funday", startTime: "09:00", endTime: "17:00" }]],
    ["off-grid time", [{ dayOfWeek: "Monday", startTime: "09:15", endTime: "17:00" }]],
  ])("rejects %s", (_, input) => {
    expect(validateHours(input).error).toEqual(expect.any(String));
  });
});
