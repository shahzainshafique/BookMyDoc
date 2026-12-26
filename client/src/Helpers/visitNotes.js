// The parts of a visit's notes, in the order a doctor writes them.
export const NOTE_PARTS = [
  { key: "complaint", label: "Reason for visit", rows: 2 },
  { key: "history", label: "History", rows: 4 },
  { key: "findings", label: "Findings", rows: 3 },
  { key: "assessment", label: "Assessment", rows: 2 },
  { key: "plan", label: "Plan", rows: 4 },
  { key: "followUp", label: "Follow-up", rows: 2 },
];

export const PATIENT_PART = { key: "patientSummary", label: "Summary for the patient", rows: 5 };

export const MAX_PART = 4000;

export const emptyNotes = () =>
  Object.fromEntries([...NOTE_PARTS, PATIENT_PART].map((p) => [p.key, ""]));

// "Thursday, 24 December 2026" for a visit stored at UTC midnight.
export const visitDayLabel = (date) => {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
};

// What a save would change, so the page can warn before leaving.
export const notesChanged = (saved, current) =>
  Object.keys(current).some((k) => (saved?.[k] || "") !== (current[k] || ""));
