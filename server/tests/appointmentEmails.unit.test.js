const { buildMessages, formatWhen } = require("../lib/appointmentEmails");

const doctor = { firstname: "Sarah", lastname: "Mitchell", specialization: "Cardiology", email: "sarah@clinic.com" };
const patient = { firstname: "Ana", lastname: "Lee", email: "ana@example.com" };
const appointment = { appointmentDate: new Date("2026-12-28T00:00:00Z"), appointmentTime: "10:00", appointmentLocation: "Clinic" };
const previous = { appointmentDate: new Date("2026-12-27T00:00:00Z"), appointmentTime: "09:30" };
const appUrl = "https://bookmydoc.example";

const byTo = (messages) => Object.fromEntries(messages.map((m) => [m.to, m]));

describe("formatWhen", () => {
  test("reads the stored UTC day, whatever the server's time zone", () => {
    expect(formatWhen(appointment)).toEqual({ long: "Monday 28 December 2026 at 10:00", short: "Mon 28 Dec, 10:00" });
  });
});

describe("booked", () => {
  test("the patient gets a confirmation and the doctor a heads-up", () => {
    const { messages, skipped } = buildMessages("booked", { doctor, patient, appointment, actor: "patient", appUrl });
    expect(skipped).toEqual([]);
    const m = byTo(messages);
    expect(m["ana@example.com"].subject).toBe("Booked: Dr. Sarah Mitchell, Mon 28 Dec, 10:00");
    expect(m["ana@example.com"].text).toContain(
      "You're booked with Dr. Sarah Mitchell (Cardiology) on Monday 28 December 2026 at 10:00, at Clinic."
    );
    expect(m["ana@example.com"].text).toContain("https://bookmydoc.example/patient/appointments");
    expect(m["sarah@clinic.com"].subject).toBe("New appointment: Ana Lee, Mon 28 Dec, 10:00");
    expect(m["sarah@clinic.com"].text).toContain("Ana Lee booked a visit with you on Monday 28 December 2026 at 10:00, at Clinic.");
    expect(m["sarah@clinic.com"].text).toContain("https://bookmydoc.example/docdash");
  });

  test("a doctor booking for a patient is worded as the doctor's doing", () => {
    const { messages } = buildMessages("booked", { doctor, patient, appointment, actor: "doctor", appUrl });
    const m = byTo(messages);
    expect(m["ana@example.com"].text).toContain("Dr. Sarah Mitchell booked a visit for you on Monday 28 December 2026 at 10:00, at Clinic.");
    expect(m["sarah@clinic.com"].text).toContain("You booked Ana Lee in on Monday 28 December 2026 at 10:00, at Clinic.");
  });
});

describe("cancelled", () => {
  test("says who cancelled", () => {
    const byPatient = byTo(buildMessages("cancelled", { doctor, patient, appointment, actor: "patient", appUrl }).messages);
    expect(byPatient["ana@example.com"].subject).toBe("Cancelled: Dr. Sarah Mitchell, Mon 28 Dec, 10:00");
    expect(byPatient["ana@example.com"].text).toContain("You cancelled your visit with Dr. Sarah Mitchell on Monday 28 December 2026 at 10:00.");
    expect(byPatient["sarah@clinic.com"].text).toContain("Ana Lee cancelled their visit on Monday 28 December 2026 at 10:00. The time is open again.");

    const byDoctor = byTo(buildMessages("cancelled", { doctor, patient, appointment, actor: "doctor", appUrl }).messages);
    expect(byDoctor["ana@example.com"].text).toContain("Dr. Sarah Mitchell cancelled your visit on Monday 28 December 2026 at 10:00.");
    expect(byDoctor["sarah@clinic.com"].text).toContain("You cancelled Ana Lee's visit on Monday 28 December 2026 at 10:00. The time is open again.");
  });
});

describe("rescheduled", () => {
  test("gives the old and the new time", () => {
    const m = byTo(buildMessages("rescheduled", { doctor, patient, appointment, previous, actor: "doctor", appUrl }).messages);
    expect(m["ana@example.com"].subject).toBe("Moved: Dr. Sarah Mitchell, now Mon 28 Dec, 10:00");
    expect(m["ana@example.com"].text).toContain(
      "Dr. Sarah Mitchell moved your visit from Sunday 27 December 2026 at 09:30 to Monday 28 December 2026 at 10:00."
    );
    expect(m["sarah@clinic.com"].text).toContain(
      "You moved Ana Lee's visit from Sunday 27 December 2026 at 09:30 to Monday 28 December 2026 at 10:00."
    );
  });
});

describe("who gets nothing", () => {
  test("demo accounts and patients with no email are skipped, with the reason", () => {
    const { messages, skipped } = buildMessages("booked", {
      doctor: { ...doctor, isDemo: true },
      patient: { ...patient, email: undefined },
      appointment,
      actor: "patient",
      appUrl,
    });
    expect(messages).toEqual([]);
    expect(skipped).toEqual([
      { who: "patient", reason: "no email address", subject: "Booked: Dr. Sarah Mitchell, Mon 28 Dec, 10:00" },
      { who: "doctor", reason: "demo account", subject: "New appointment: Ana Lee, Mon 28 Dec, 10:00" },
    ]);
  });

  test("names are escaped in the HTML part", () => {
    const { messages } = buildMessages("booked", {
      doctor, patient: { ...patient, firstname: "<b>Ana</b>" }, appointment, actor: "patient", appUrl,
    });
    const toDoctor = byTo(messages)["sarah@clinic.com"];
    expect(toDoctor.html).toContain("&lt;b&gt;Ana&lt;/b&gt;");
    expect(toDoctor.html).not.toContain("<b>Ana</b>");
  });

  test("with no app address there is no link", () => {
    const { messages } = buildMessages("booked", { doctor, patient, appointment, actor: "patient" });
    expect(messages[0].text).not.toContain("http");
  });
});
