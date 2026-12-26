import { describe, expect, test } from "vitest";
import { flagCounts, reportTitle, isWorking, uploadProblem, reportDate } from "../reports";

const values = [
  { name: "Hb", flag: "low" },
  { name: "LDL", flag: "high" },
  { name: "HDL", flag: "normal" },
  { name: "Urine", flag: "abnormal" },
  { name: "X", flag: "unknown" },
];

describe("flagCounts", () => {
  test("counts out-of-range values apart from normal ones", () => {
    expect(flagCounts(values)).toEqual({ outOfRange: 3, normal: 1, total: 5 });
    expect(flagCounts(undefined)).toEqual({ outOfRange: 0, normal: 0, total: 0 });
  });
});

describe("reportTitle", () => {
  test("uses the AI's title once there is one, else the file name without extension", () => {
    expect(reportTitle({ status: "ready", summary: { title: "Lipid panel" }, filename: "x.pdf" })).toBe("Lipid panel");
    expect(reportTitle({ status: "processing", filename: "blood-test_march.pdf" })).toBe("blood-test_march");
    expect(reportTitle({ status: "ready", summary: { title: "" }, filename: "scan.png" })).toBe("scan");
  });
});

describe("isWorking", () => {
  test("is true while any report is still being read", () => {
    expect(isWorking([{ status: "ready" }, { status: "processing" }])).toBe(true);
    expect(isWorking([{ status: "ready" }, { status: "failed" }])).toBe(false);
    expect(isWorking([])).toBe(false);
  });
});

describe("uploadProblem", () => {
  test("checks type and size before anything is sent", () => {
    expect(uploadProblem({ type: "application/pdf", size: 1000 })).toBe(null);
    expect(uploadProblem({ type: "image/jpeg", size: 5 * 1024 * 1024 })).toBe(null);
    expect(uploadProblem({ type: "image/gif", size: 10 })).toBe("Upload a PDF, JPEG or PNG file.");
    expect(uploadProblem({ type: "image/png", size: 5 * 1024 * 1024 + 1 })).toBe("Files must be 5 MB or smaller.");
  });
});

describe("reportDate", () => {
  test("is a short readable date", () => {
    expect(reportDate("2026-12-12T09:00:00.000Z", "en-GB")).toBe("12 Dec 2026");
  });
});
