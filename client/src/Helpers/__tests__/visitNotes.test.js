import { describe, expect, test } from "vitest";
import { emptyNotes, notesChanged, visitDayLabel, NOTE_PARTS, PATIENT_PART } from "../visitNotes";

describe("visit notes helpers", () => {
  test("empty notes have every part", () => {
    expect(Object.keys(emptyNotes())).toEqual([...NOTE_PARTS.map((p) => p.key), PATIENT_PART.key]);
    expect(Object.values(emptyNotes()).every((v) => v === "")).toBe(true);
  });

  test("labels the visit day in UTC", () => {
    expect(visitDayLabel("2026-12-24T00:00:00.000Z")).toBe("Thursday, 24 December 2026");
    expect(visitDayLabel("nope")).toBe("");
  });

  test("notices edits, treating missing as empty", () => {
    const current = { ...emptyNotes(), plan: "Rest" };
    expect(notesChanged(null, emptyNotes())).toBe(false);
    expect(notesChanged(null, current)).toBe(true);
    expect(notesChanged({ plan: "Rest" }, current)).toBe(false);
  });
});
