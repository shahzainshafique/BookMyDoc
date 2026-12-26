const { notifyAppointment } = require("../lib/notifyAppointment");
const Patient = require("../models/Patients.model");
const { slotProblem } = require("../lib/bookingCheck");
const mongoose = require("mongoose");
const { v4: uuidv4 } = require("uuid");
const Doctor = require("../models/Doctors.model");
const { signToken } = require("../middleware/auth");

//create new Patient
exports.createPatient = async (req, res) => {
  try {
    const { firstname, lastname, phonenumber, email, password } = req.body;
    // Self sign-up always creates a full (non-guest) account with no
    // appointments; those fields are never taken from the request.
    const patient = new Patient({
      firstname,
      lastname,
      phonenumber,
      email,
      password,
      isGuest: false,
    });
    await patient.save();
    return res.status(200).send(patient);
  } catch (error) {
    console.error("Error creating patient:", error);
    if (error.code === 11000) {
      return res.status(409).send({ error: "Email already exists!" });
    }
    if (error.name === "ValidationError") {
      return res.status(400).send({ error: error.message });
    }
    return res.status(500).send({ error: "Internal Server Error" });
  }
};

exports.loginPatient = async (req, res) => {
  try {
    // Guest records created by doctors have no password and cannot log in.
    const patient = await Patient.findOne({
      email: String(req.body.email || ""),
      isGuest: { $ne: true },
    });
    if (!patient || !patient.password) {
      return res.status(401).send({ error: "Invalid email or password!" });
    }
    patient.comparePassword(String(req.body.password || ""), (err, isMatch) => {
      // Reject on hashing error OR when the password does not match.
      if (err || !isMatch) {
        return res.status(401).send({ error: "Invalid email or password!" });
      }
      const token = signToken(patient._id, "patient", "1h");
      return res
        .status(200)
        .send({ patient, token, expiresIn: "3600", userType: "patient" });
    });
  } catch (exp) {
    console.error("Error logging in patient:", exp);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};

exports.bookAppointment = async (req, res) => {
  try {
    // The authenticated patient can only book for themselves.
    const patientId = req.user.id;
    const {
      doctorId,
      appointmentDate,
      appointmentTime,
      appointmentLocation,
    } = req.body;

    if (!mongoose.Types.ObjectId.isValid(doctorId)) {
      return res.status(400).send({ error: "Invalid doctor ID" });
    }
    if (!appointmentDate || !appointmentTime) {
      return res
        .status(400)
        .send({ error: "Appointment date and time are required" });
    }

    // Location is required by the schema; default to the clinic when omitted.
    const location = appointmentLocation || "Clinic";

    // A shared id keeps the doctor's and patient's copies of the
    // appointment in sync so it can later be cancelled/rescheduled.
    const appointmentId = uuidv4();

    // Only open slots inside the doctor's working hours can be booked.
    const problem = await slotProblem(doctorId, appointmentDate, appointmentTime);
    if (problem) return res.status(problem.status).send({ error: problem.error });

    // Begin transaction
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      // Update patient record
      await Patient.findByIdAndUpdate(
        patientId,
        {
          $push: {
            appointments: {
              appointmentId,
              doctor: doctorId,
              appointmentDate,
              appointmentTime,
              appointmentLocation: location,
            },
          },
        },
        { new: true, session }
      );

      // Update doctor record to add the appointment
      await Doctor.findByIdAndUpdate(
        doctorId,
        {
          $push: {
            appointments: {
              appointmentId,
              patient: patientId,
              appointmentDate,
              appointmentTime,
              appointmentLocation: location,
            },
          },
        },
        { new: true, session }
      );

      // Commit the transaction
      await session.commitTransaction();
      session.endSession();

      notifyAppointment("booked", { doctorId, patientId, appointmentId, actor: "patient" });
      return res.status(201).send({
        message: "Appointment booked successfully",
        appointment: {
          appointmentId,
          doctor: doctorId,
          appointmentDate,
          appointmentTime,
          appointmentLocation: location,
        },
      });
    } catch (error) {
      // Abort the transaction in case of an error
      await session.abortTransaction();
      session.endSession();
      throw error;
    }
  } catch (error) {
    console.log(error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};

// Return the authenticated patient's appointments with doctor details.
exports.getPatientAppointments = async (req, res) => {
  try {
    const patientId = req.user.id;

    const patient = await Patient.findById(patientId).populate({
      path: "appointments.doctor",
      select: "firstname lastname specialization profileImage",
    });

    if (!patient) {
      return res.status(404).send({ error: "Patient not found" });
    }

    // Newest appointments first.
    const appointments = [...patient.appointments].sort(
      (a, b) => new Date(b.appointmentDate) - new Date(a.appointmentDate)
    );

    return res.status(200).send({ appointments });
  } catch (error) {
    console.log(error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};

const CLOSED = ["cancelled", "completed"];
const MESSAGES = {
  invalid: "Missing or invalid appointment details",
  notFound: "Appointment not found",
  closed: "This appointment can't be changed any more",
};

// Finds one of the signed-in patient's own appointments with that doctor.
// Returns { appointment } or { status, error } to send back.
const findOwnAppointment = async (patientId, doctorId, appointmentId) => {
  if (
    typeof appointmentId !== "string" ||
    !appointmentId ||
    !mongoose.Types.ObjectId.isValid(doctorId)
  ) {
    return { status: 400, error: MESSAGES.invalid };
  }
  const patient = await Patient.findOne(
    {
      _id: patientId,
      appointments: { $elemMatch: { appointmentId, doctor: new mongoose.Types.ObjectId(doctorId) } },
    },
    { "appointments.$": 1 }
  );
  if (!patient) return { status: 404, error: MESSAGES.notFound };
  const appointment = patient.appointments[0];
  if (CLOSED.includes(appointment.appointmentStatus)) {
    return { status: 409, error: MESSAGES.closed };
  }
  return { appointment };
};

// Applies the same change to the patient's and the doctor's copy, in one
// transaction, only while the appointment is still open on both.
const updateBothCopies = async (patientId, doctorId, appointmentId, changes) => {
  const open = { appointmentId, appointmentStatus: { $nin: CLOSED } };
  const session = await mongoose.startSession();
  try {
    let changed = false;
    await session.withTransaction(async () => {
      const patientUpdate = await Patient.updateOne(
        { _id: patientId, appointments: { $elemMatch: open } },
        { $set: changes },
        { session }
      );
      const doctorUpdate = await Doctor.updateOne(
        { _id: doctorId, appointments: { $elemMatch: open } },
        { $set: changes },
        { session }
      );
      // Matched, not modified: moving an appointment to the time it already
      // has changes nothing, and is still fine.
      changed = patientUpdate.matchedCount === 1 && doctorUpdate.matchedCount === 1;
      if (!changed) throw new Error("not changed");
    }).catch((error) => {
      if (error.message !== "not changed") throw error;
    });
    return changed;
  } finally {
    session.endSession();
  }
};

exports.cancelAppointment = async (req, res) => {
  try {
    const patientId = req.user.id;
    const { appointmentId, doctorId } = req.body || {};
    const found = await findOwnAppointment(patientId, doctorId, appointmentId);
    if (found.error) return res.status(found.status).send({ error: found.error });

    const changed = await updateBothCopies(patientId, doctorId, appointmentId, {
      "appointments.$.appointmentStatus": "cancelled",
    });
    if (!changed) return res.status(409).send({ error: MESSAGES.closed });
    notifyAppointment("cancelled", { doctorId, patientId, appointmentId, actor: "patient" });
    return res.status(200).send({ message: "Appointment cancelled successfully" });
  } catch (error) {
    console.error("Error cancelling appointment:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};

exports.reScheduleAppointment = async (req, res) => {
  try {
    const patientId = req.user.id;
    const { appointmentId, doctorId, newAppointmentDate, newAppointmentTime } = req.body || {};
    const found = await findOwnAppointment(patientId, doctorId, appointmentId);
    if (found.error) return res.status(found.status).send({ error: found.error });

    // The new time must be an open slot; the appointment's own slot counts as open.
    const problem = await slotProblem(doctorId, newAppointmentDate, newAppointmentTime, {
      ignoreAppointmentId: appointmentId,
    });
    if (problem) return res.status(problem.status).send({ error: problem.error });

    const changed = await updateBothCopies(patientId, doctorId, appointmentId, {
      "appointments.$.appointmentDate": new Date(`${newAppointmentDate}T00:00:00Z`),
      "appointments.$.appointmentTime": newAppointmentTime,
      "appointments.$.appointmentStatus": "rescheduled",
    });
    if (!changed) return res.status(409).send({ error: MESSAGES.closed });
    const { appointmentDate, appointmentTime } = found.appointment;
    notifyAppointment("rescheduled", {
      doctorId, patientId, appointmentId, actor: "patient", previous: { appointmentDate, appointmentTime },
    });
    return res.status(200).send({ message: "Appointment rescheduled successfully" });
  } catch (error) {
    console.error("Error rescheduling appointment:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};
