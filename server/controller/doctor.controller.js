const { notifyAppointment } = require("../lib/notifyAppointment");
const { default: mongoose } = require("mongoose");
const multer = require("multer");
const Doctor = require("../models/Doctors.model");
const Patient = require("../models/Patients.model");
const { v4: uuidv4 } = require("uuid");
const { signToken } = require("../middleware/auth");
const { saveFile, deleteFile } = require("../config/fileStore");
const { parseDayKey, daySlots, validateHours } = require("../lib/schedule");
const { slotProblem } = require("../lib/bookingCheck");
const fs = require("fs");
const path = require("path");

const UPLOAD_DIR = path.join(__dirname, "../uploads");
const ALLOWED_IMAGE_TYPES = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
};

// Files are kept in memory only until they're saved to the database.
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: function (req, file, cb) {
    if (ALLOWED_IMAGE_TYPES[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error("Only .jpeg or .png files are allowed!"));
    }
  },
});

// Copies only the listed fields that are present in the request body.
const pick = (source, fields) =>
  fields.reduce((acc, field) => {
    if (source && source[field] !== undefined) {
      acc[field] = source[field];
    }
    return acc;
  }, {});

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// The doctor id always comes from the token. A different id in the URL or
// body means the caller is trying to act on another doctor's data.
const resolveDoctorId = (req, res) => {
  const doctorId = req.user.id;
  const requested = (req.params && req.params.doctorId) || (req.body && req.body.doctorId);
  if (requested && requested !== doctorId) {
    res.status(403).send({ error: "Forbidden" });
    return null;
  }
  return doctorId;
};
module.exports.upload = upload;

// Working hours arrive as an array (JSON signup) or a JSON string (the
// profile form is multipart). Returns { slots } or { error }.
const readHours = (value) => {
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch (e) {
      return { error: "Working hours must be a list of days" };
    }
  }
  return validateHours(value);
};

// Deletes a doctor's previous photo, whether it is in the database
// ("api/files/<id>") or, for older accounts, on disk ("uploads/<name>").
const deleteOldImage = async (profileImage) => {
  if (!profileImage) return;
  if (profileImage.startsWith("api/files/")) {
    await deleteFile(profileImage.slice("api/files/".length));
  } else if (profileImage.startsWith("uploads/")) {
    const oldPath = path.join(UPLOAD_DIR, path.basename(profileImage));
    if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
  }
};

exports.updateDoctorProfile = async (req, res) => {
  const doctorId = resolveDoctorId(req, res);
  if (!doctorId) return;
  // Only profile fields can be changed here: never the password, email,
  // appointments or waitlist.
  const updateData = pick(req.body, [
    "firstname",
    "lastname",
    "specialization",
    "availableSlots",
  ]);
  try {
    if (updateData.availableSlots !== undefined) {
      const hours = readHours(updateData.availableSlots);
      if (hours.error) return res.status(400).send({ error: hours.error });
      updateData.availableSlots = hours.slots;
    }
    // Find the doctor to get the existing profile image
    const doctor = await Doctor.findById(doctorId);

    if (!doctor) {
      return res.status(404).json({ message: "Doctor not found." });
    }
    // The demo doctor is shared by every visitor, so its profile is fixed.
    if (doctor.isDemo) {
      return res.status(403).send({ error: "Profile changes are turned off in the demo." });
    }

    let newFileId = null;
    if (req.file) {
      newFileId = await saveFile(req.file.buffer, {
        filename: `profile-${doctorId}`,
        contentType: req.file.mimetype,
        ownerId: doctorId,
      });
      updateData.profileImage = `api/files/${newFileId}`;
    }

    // Update the doctor's profile
    const updatedDoctor = await Doctor.findByIdAndUpdate(doctorId, updateData, {
      new: true,
      runValidators: true,
    });

    if (newFileId) await deleteOldImage(doctor.profileImage);

    res
      .status(200)
      .json({ message: "Doctor profile updated.", doctor: updatedDoctor });
  } catch (error) {
    console.error("Error updating doctor profile:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

exports.createDoctor = async (req, res) => {
  try {
    if (req.body && req.body.availableSlots !== undefined) {
      const hours = readHours(req.body.availableSlots);
      if (hours.error) return res.status(400).send({ error: hours.error });
      req.body.availableSlots = hours.slots;
    }
    const doctor = new Doctor(
      pick(req.body, [
        "firstname",
        "lastname",
        "email",
        "password",
        "specialization",
        "availableSlots",
      ])
    );
    doctor.isVerified = false;
    await doctor.save();
    return res.status(200).send(doctor);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).send({ error: "Email already exists!" });
    }
    if (error.name === "ValidationError") {
      return res.status(400).send({ error: error.message });
    }
    console.error("Error creating doctor:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};

exports.loginDoctor = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ email: String(req.body.email || "") });
    if (!doctor) {
      return res.status(401).send({ error: "Invalid email or password!" });
    }
    doctor.comparePassword(String(req.body.password || ""), (err, isMatch) => {
      if (err || !isMatch) {
        return res.status(401).send({ error: "Invalid email or password!" });
      }
      if (doctor.isVerified === false) {
        return res.status(403).send({
          error: "Please verify your email before logging in.",
          needsVerification: true,
          email: doctor.email,
        });
      }
      const token = signToken(doctor._id, "doctor", "1d");
      return res
        .status(200)
        .send({ doctor, token, expiresIn: "86400", userType: "doctor" });
    });
  } catch (error) {
    console.error("Error logging in doctor:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};

exports.addToWaitlist = async (req, res) => {
  try {
    const { patientId, doctorId, requestDate, requestTime } = req.body;

    const doctor = await Doctor.findById(doctorId);

    if (!doctor) {
      return res.status(404).send({ error: "Doctor not found!" });
    }

    const isSlotBooked = doctor.appointments.some((appointment) => {
      appointment.appointmentDate.getTime() ===
        new Date(requestDate).getTime() &&
        appointment.appointmentTime === requestTime &&
        appointment.appointmentStatus === "pending";
    });

    if (isSlotBooked) {
      doctor.waitlist.push({
        patient: patientId,
        requestedDate: new Date(requestDate),
        requestedTime: requestTime,
      });
      await doctor.save();
      return res.status(200).send({ message: "Added to waitlist" });
    }
    return res
      .status(200)
      .send({ message: "Slot is available, you can book an appointment" });
  } catch (error) {
    console.log(error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};
exports.getTotalAppointments = async (req, res) => {
  try {
    const doctorId = resolveDoctorId(req, res);
    if (!doctorId) return;
    const totalAppointments = await Doctor.aggregate([
      {
        $match: {
          _id: new mongoose.Types.ObjectId(doctorId),
        },
      },
      {
        $unwind: "$appointments",
      },
      {
        $group: {
          _id: doctorId,
          totalAppointments: { $sum: 1 },
        },
      },
      {
        $sort: {
          totalAppointments: -1,
        },
      },
    ]);

    if (!totalAppointments) {
      return res.status(404).send({ message: "No Appointments Found" });
    }
    return res
      .status(200)
      .send(totalAppointments[0] || { _id: doctorId, totalAppointments: 0 });
  } catch (error) {
    console.error("Error counting appointments:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};

// "YYYY-MM-DD" for a stored appointment date. Dates are saved from the
// client's date picker as UTC midnight, so the UTC day is the booked day.
const toDayKey = (date) => new Date(date).toISOString().split("T")[0];

const isDayKey = (value) =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !isNaN(new Date(value).getTime());

// Lists the doctor's appointments, optionally only those on ?date=YYYY-MM-DD
// or within ?from=YYYY-MM-DD&to=YYYY-MM-DD (both days included), ordered by
// date and time.
exports.fetchDoctorAppointments = async (req, res) => {
  try {
    const doctorId = resolveDoctorId(req, res);
    if (!doctorId) return;
    const { date, from, to } = req.query;

    if (date !== undefined && !isDayKey(date)) {
      return res.status(400).send({ message: "Invalid date format" });
    }
    const ranged = from !== undefined || to !== undefined;
    if (ranged && (!isDayKey(from) || !isDayKey(to) || from > to)) {
      return res.status(400).send({ message: "Invalid date range" });
    }

    const doctor = await Doctor.findById(doctorId)
      .select("appointments")
      .populate(
        "appointments.patient",
        "firstname lastname phonenumber email isGuest"
      );
    if (!doctor) {
      return res.status(404).send({ error: "Doctor not found." });
    }

    const appointments = doctor.appointments
      .filter((appointment) => {
        const day = toDayKey(appointment.appointmentDate);
        if (date && day !== date) return false;
        if (ranged && (day < from || day > to)) return false;
        return true;
      })
      .sort(
        (a, b) =>
          toDayKey(a.appointmentDate).localeCompare(toDayKey(b.appointmentDate)) ||
          String(a.appointmentTime).localeCompare(String(b.appointmentTime))
      );

    return res.status(200).send({ appointments });
  } catch (error) {
    console.log(error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};

// The logged-in doctor's own profile.
exports.getDoctorProfile = async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.user.id).select(
      "firstname lastname email specialization profileImage availableSlots"
    );
    if (!doctor) {
      return res.status(404).send({ error: "Doctor not found." });
    }
    return res.status(200).send({ doctor });
  } catch (error) {
    console.error("Error fetching doctor profile:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};

// Dashboard numbers for the logged-in doctor. ?date=YYYY-MM-DD is the
// doctor's "today" (their local date); it defaults to the server's UTC date.
exports.getDoctorStats = async (req, res) => {
  try {
    const { date } = req.query;
    if (date !== undefined && !isDayKey(date)) {
      return res.status(400).send({ message: "Invalid date format" });
    }
    const today = date || toDayKey(new Date());

    const doctor = await Doctor.findById(req.user.id).select("appointments");
    if (!doctor) {
      return res.status(404).send({ error: "Doctor not found." });
    }

    const active = doctor.appointments.filter(
      (a) => a.appointmentStatus !== "cancelled"
    );
    const patients = new Set(
      active.filter((a) => a.patient).map((a) => a.patient.toString())
    );

    return res.status(200).send({
      patients: patients.size,
      today: active.filter((a) => toDayKey(a.appointmentDate) === today).length,
      upcoming: active.filter(
        (a) =>
          toDayKey(a.appointmentDate) > today && a.appointmentStatus !== "completed"
      ).length,
      completed: active.filter((a) => a.appointmentStatus === "completed").length,
    });
  } catch (error) {
    console.error("Error fetching doctor stats:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};
exports.cancelAppointment = async (req, res) => {
  const doctorId = resolveDoctorId(req, res);
  if (!doctorId) return;

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { appointmentId, patientId } = req.body;
    // Validate inputs
    if (
      !appointmentId ||
      !mongoose.Types.ObjectId.isValid(doctorId) ||
      !mongoose.Types.ObjectId.isValid(patientId)
    ) {
      throw new Error("Invalid appointment or IDs provided");
    }

    // Update the doctor's document
    const doctorUpdate = await Doctor.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(doctorId),
        appointments: {
          $elemMatch: {
            appointmentId,
            appointmentStatus: { $nin: ["completed", "cancelled"] },
          },
        },
      },
      {
        $set: { "appointments.$.appointmentStatus": "cancelled" },
      },
      { session, new: true }
    );
    if (!doctorUpdate) {
      throw new Error(
        "Doctor or appointment not found, or appointment already completed/cancelled"
      );
    }
    // Update the patient's document
    const patientUpdate = await Patient.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(patientId),
        appointments: {
          $elemMatch: {
            appointmentId,
            appointmentStatus: { $nin: ["completed", "cancelled"] },
          },
        },
      },
      {
        $set: { "appointments.$.appointmentStatus": "cancelled" },
      },
      { session, new: true }
    );

    if (!patientUpdate) {
      throw new Error(
        "Patient or appointment not found, or appointment already completed/cancelled"
      );
    }

    // Commit the transaction
    await session.commitTransaction();
    session.endSession();

    notifyAppointment("cancelled", { doctorId, patientId, appointmentId, actor: "doctor" });
    return res.status(200).json({
      message: "Appointment cancelled successfully",
    });
  } catch (error) {
    // Abort the transaction in case of an error
    await session.abortTransaction();
    session.endSession();
    console.error("Error in cancelAppointment:", error);
    return res
      .status(400)
      .json({ error: error.message || "Could not cancel appointment" });
  }
};

exports.rescheduleAppointment = async (req, res) => {
  try {
    const doctorId = resolveDoctorId(req, res);
    if (!doctorId) return;
    const {
      appointmentId,
      patientId,
      oldAppointmentDate,
      oldAppointmentTime,
      newAppointmentDate,
      newAppointmentTime,
    } = req.body;

    if (!mongoose.Types.ObjectId.isValid(patientId)) {
      return res.status(400).send({ error: "Invalid patient ID" });
    }
    // Identify the appointment by its id when given; otherwise by its old
    // date and time. Cancelled or completed ones are never moved, so a
    // cancelled slot that was booked again can't be picked up by mistake.
    const open = { appointmentStatus: { $nin: ["cancelled", "completed"] } };
    let which;
    if (typeof appointmentId === "string" && appointmentId) {
      which = { appointmentId, ...open };
    } else {
      // The dashboard sends the old date as stored (a full UTC timestamp).
      const oldDay =
        typeof oldAppointmentDate === "string" && !Number.isNaN(new Date(oldAppointmentDate).getTime())
          ? new Date(oldAppointmentDate).toISOString().slice(0, 10)
          : null;
      if (!parseDayKey(oldDay) || typeof oldAppointmentTime !== "string") {
        return res.status(400).send({ error: "Invalid date or time" });
      }
      which = { appointmentDate: new Date(`${oldDay}T00:00:00Z`), appointmentTime: oldAppointmentTime, ...open };
    }

    const current = await Doctor.findOne(
      { _id: doctorId, appointments: { $elemMatch: { ...which, patient: new mongoose.Types.ObjectId(patientId) } } },
      { "appointments.$": 1 }
    );
    if (!current) {
      return res.status(404).send({ message: "Appointment not found for the doctor" });
    }
    const target = current.appointments[0];

    // The new time must be an open slot; the appointment's own slot counts as open.
    const problem = await slotProblem(doctorId, newAppointmentDate, newAppointmentTime, {
      ignoreAppointmentId: target.appointmentId,
    });
    if (problem) return res.status(problem.status).send({ error: problem.error });

    const changes = {
      "appointments.$.appointmentDate": new Date(newAppointmentDate),
      "appointments.$.appointmentTime": newAppointmentTime,
      "appointments.$.appointmentStatus": "rescheduled",
    };
    const session = await mongoose.startSession();
    session.startTransaction();
    const notFound = async (message) => {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).send({ message });
    };
    try {
      const patientUpdate = await Patient.findOneAndUpdate(
        {
          _id: new mongoose.Types.ObjectId(patientId),
          appointments: { $elemMatch: { appointmentId: target.appointmentId } },
        },
        { $set: changes },
        { session, new: true }
      );
      if (!patientUpdate) return notFound("Appointment not found for the patient");

      const doctorUpdate = await Doctor.findOneAndUpdate(
        {
          _id: new mongoose.Types.ObjectId(doctorId),
          appointments: { $elemMatch: { appointmentId: target.appointmentId } },
        },
        { $set: changes },
        { session, new: true }
      );
      if (!doctorUpdate) return notFound("Appointment not found for the doctor");

      await session.commitTransaction();
      session.endSession();

      notifyAppointment("rescheduled", {
        doctorId,
        patientId,
        appointmentId: target.appointmentId,
        actor: "doctor",
        previous: { appointmentDate: target.appointmentDate, appointmentTime: target.appointmentTime },
      });
      return res
        .status(200)
        .send({ message: "Appointment rescheduled successfully" });
    } catch (error) {
      await session.abortTransaction();
      session.endSession();
      console.error("Error rescheduling appointment:", error);
      return res.status(500).send({ error: "Internal Server Error" });
    }
  } catch (error) {
    console.error("Error rescheduling appointment:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};
exports.createDocAppointment = async (req, res) => {
  try {
    const doctorId = resolveDoctorId(req, res);
    if (!doctorId) return;
    const {
      patientId,
      appointmentDate,
      appointmentTime,
      appointmentLocation,
    } = req.body;

    if (!mongoose.Types.ObjectId.isValid(patientId)) {
      return res.status(400).send({ error: "Invalid patient ID" });
    }
    if (!(await Patient.exists({ _id: patientId }))) {
      return res.status(404).send({ error: "Patient not found" });
    }

    // Generate a unique appointment ID
    const appointmentId = uuidv4();

    // Only open slots inside the doctor's working hours can be booked.
    const problem = await slotProblem(doctorId, appointmentDate, appointmentTime);
    if (problem) return res.status(problem.status).send({ error: problem.error });

    // Begin transaction
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      // Add appointment to patient record
      await Patient.findByIdAndUpdate(
        patientId,
        {
          $push: {
            appointments: {
              appointmentId, // Use the same appointment ID
              doctor: doctorId,
              appointmentDate,
              appointmentTime,
              appointmentLocation,
            },
          },
        },
        { new: true, session }
      );

      // Add appointment to doctor record
      await Doctor.findByIdAndUpdate(
        doctorId,
        {
          $push: {
            appointments: {
              appointmentId, // Use the same appointment ID
              patient: patientId,
              appointmentDate,
              appointmentTime,
              appointmentLocation,
            },
          },
        },
        { new: true, session }
      );

      // Commit the transaction
      await session.commitTransaction();
      session.endSession();

      notifyAppointment("booked", { doctorId, patientId, appointmentId, actor: "doctor" });
      return res.status(201).send({
        message: "Appointment booked successfully",
        appointment: {
          appointmentId,
          doctor: doctorId,
          appointmentDate,
          appointmentTime,
          appointmentLocation,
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
// Doctors add walk-in patients as guest records. They never set a
// password or appointments for the patient.
exports.createPatient = async (req, res) => {
  try {
    // Walk-ins added by the demo doctor are demo data, removed by the reset.
    const fromDemo = Boolean(await Doctor.exists({ _id: req.user.id, isDemo: true }));
    const patient = new Patient({
      ...pick(req.body, ["firstname", "lastname", "phonenumber", "email"]),
      isGuest: true,
      isDemo: fromDemo,
    });
    await patient.save();
    return res.status(200).send(patient);
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).send({ error: error.message });
    }
    console.error("Error creating patient:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};
// Public-facing list of doctors used by patients to browse and book.
// Supports optional ?search= (name/specialization) and ?specialization= filters.
exports.getAllDoctors = async (req, res) => {
  try {
    const { search, specialization } = req.query;
    const query = {};

    if (typeof specialization === "string" && specialization) {
      query.specialization = specialization;
    }

    if (typeof search === "string" && search) {
      // Treat the search text literally, not as a regular expression.
      const pattern = escapeRegex(search.slice(0, 100));
      query.$or = [
        { firstname: { $regex: pattern, $options: "i" } },
        { lastname: { $regex: pattern, $options: "i" } },
        { specialization: { $regex: pattern, $options: "i" } },
      ];
    }

    // Only expose non-sensitive fields (never password/appointments/waitlist).
    const doctors = await Doctor.find(query).select(
      "firstname lastname specialization profileImage availableSlots"
    );

    return res.status(200).send(doctors);
  } catch (error) {
    console.error("Error fetching doctors:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};

exports.getPatientsByDoc = async (req, res) => {
  try {
    const doctorId = req.user.id;

    // Find appointments for this doctor across all patients
    const patientsWithAppointments = await Patient.find({
      "appointments.doctor": doctorId,
    }).select("firstname lastname phonenumber appointments");

    // Transform the results to get unique patients with their appointment details
    const uniquePatients = patientsWithAppointments.map((patient) => ({
      _id: patient._id,
      firstname: patient.firstname,
      lastname: patient.lastname,
      phonenumber: patient.phonenumber,
      appointments: patient.appointments.filter(
        (app) => app.doctor.toString() === doctorId
      ),
    }));

    return res.status(200).json(uniquePatients);
  } catch (error) {
    console.error("Error fetching patients:", error);
    res.status(500).json({ message: "Error fetching patients" });
  }
};

// The bookable slots of one doctor's day: { date, slots: [{ time, available }] }.
// `ignore` frees an appointment's own slot, for rescheduling it.
const sendDaySlots = async (res, doctorId, date, ignore) => {
  if (!mongoose.Types.ObjectId.isValid(doctorId)) {
    return res.status(400).send({ error: "Invalid doctor ID" });
  }
  if (!parseDayKey(date)) {
    return res.status(400).send({ error: "Invalid date" });
  }
  const doctor = await Doctor.findById(doctorId, "availableSlots appointments");
  if (!doctor) return res.status(404).send({ error: "Doctor not found" });
  return res.status(200).send({
    date,
    slots: daySlots(doctor, date, { ignoreAppointmentId: ignore }),
  });
};

exports.getDoctorDaySlots = async (req, res) => {
  try {
    return await sendDaySlots(res, req.params.doctorId, req.query.date, req.query.ignore);
  } catch (error) {
    console.error("Error loading slots:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};

exports.getOwnDaySlots = async (req, res) => {
  try {
    return await sendDaySlots(res, req.user.id, req.query.date, req.query.ignore);
  } catch (error) {
    console.error("Error loading slots:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};
