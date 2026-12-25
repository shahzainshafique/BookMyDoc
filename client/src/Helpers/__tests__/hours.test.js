import { describe, expect, test } from "vitest";
import { compactHours } from "../hours";

const day = (dayOfWeek, startTime = "09:00", endTime = "17:00") => ({ dayOfWeek, startTime, endTime });

describe("compactHours", () => {
  test("says every day when all seven days match", () => {
    expect(
      compactHours(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((d) => day(d)))
    ).toBe("Every day, 09:00 to 17:00");
  });

  test("joins runs of days with the same hours", () => {
    expect(
      compactHours([day("Monday"), day("Tuesday"), day("Wednesday"), day("Thursday"), day("Friday"), day("Saturday", "10:00", "14:00")])
    ).toBe("Mon to Fri, 09:00 to 17:00. Sat, 10:00 to 14:00");
  });

  test("does not join days across a day off", () => {
    expect(compactHours([day("Monday"), day("Wednesday")])).toBe("Mon, 09:00 to 17:00. Wed, 09:00 to 17:00");
  });

  test("works in week order whatever order the hours are stored in", () => {
    expect(compactHours([day("Tuesday"), day("Monday")])).toBe("Mon to Tue, 09:00 to 17:00");
  });
});
