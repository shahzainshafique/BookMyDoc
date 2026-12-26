const mongoose = require("mongoose");
const mailer = require("./mailer");
const { buildMessages } = require("./appointmentEmails");

// Sends still in flight, so tests can wait for them.
const inFlight = new Set();

const appUrl = () => (process.env.CLIENT_ORIGIN || "").split(",")[0].trim() || null;

const run = async (event, { doctorId, patientId, appointmentId, previous, actor }) => {
  const [doctor, patient] = await Promise.all([
    mongoose.model("Doctor").findOne(
      { _id: doctorId, "appointments.appointmentId": appointmentId },
      { firstname: 1, lastname: 1, specialization: 1, email: 1, isDemo: 1, "appointments.$": 1 }
    ).lean(),
    mongoose.model("Patient").findById(patientId, { firstname: 1, lastname: 1, email: 1, isDemo: 1 }).lean(),
  ]);
  if (!doctor || !patient) return;

  const { messages, skipped } = buildMessages(event, {
    doctor,
    patient,
    appointment: doctor.appointments[0],
    previous,
    actor,
    appUrl: appUrl(),
  });
  skipped.forEach(({ who, reason, subject }) => console.log(`[email not sent: ${reason}] to ${who}: ${subject}`));
  await Promise.all(
    messages.map((m) =>
      mailer.send(m).catch((error) => console.error("Couldn't send appointment email:", error.message))
    )
  );
};

// Emails both people about a booking, cancellation or move. Call it after
// the change is saved; it never throws, so a mail problem can't undo or
// fail the change itself.
// event: "booked" | "cancelled" | "rescheduled"; actor: "patient" | "doctor";
// previous: the old { appointmentDate, appointmentTime } when rescheduled.
const notifyAppointment = (event, details) => {
  const job = run(event, details)
    .catch((error) => console.error("Couldn't send appointment email:", error.message))
    .finally(() => inFlight.delete(job));
  inFlight.add(job);
  return job;
};

const settled = () => Promise.all([...inFlight]);

module.exports = { notifyAppointment, settled };
