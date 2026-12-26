// Small helpers for lab reports, shared by the patient and doctor pages.

export const UPLOAD_TYPES = ["application/pdf", "image/jpeg", "image/png"];
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const OUT_OF_RANGE = ["low", "high", "abnormal"];

export const flagCounts = (values = []) => {
  const list = values || [];
  return {
    outOfRange: list.filter((v) => OUT_OF_RANGE.includes(v.flag)).length,
    normal: list.filter((v) => v.flag === "normal").length,
    total: list.length,
  };
};

export const reportTitle = (report) =>
  (report.status === "ready" && report.summary?.title) || report.filename.replace(/\.[^.]+$/, "");

export const isWorking = (reports) => reports.some((r) => r.status === "processing");

// The same checks the server makes, so a bad file is caught before upload.
export const uploadProblem = (file) => {
  if (!UPLOAD_TYPES.includes(file.type)) return "Upload a PDF, JPEG or PNG file.";
  if (file.size > MAX_UPLOAD_BYTES) return "Files must be 5 MB or smaller.";
  return null;
};

export const reportDate = (iso, locale) =>
  new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
