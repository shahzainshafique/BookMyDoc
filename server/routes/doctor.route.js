const express = require("express");
const {
  createDoctor,
  loginDoctor,
  getTotalAppointments,
  fetchDoctorAppointments,
  rescheduleAppointment,
  cancelAppointment,
  createDocAppointment,
  createPatient,
  getPatientsByDoc,
  updateDoctorProfile,
  getDoctorProfile,
  getDoctorStats,
  getOwnDaySlots,
  upload,
} = require("../controller/doctor.controller");
const { verifyToken, requireRole } = require("../middleware/auth");

const router = express.Router();
const doctorOnly = [verifyToken, requireRole("doctor")];

// Runs multer and turns its errors (bad type, too large) into a 400.
const uploadImage = (req, res, next) =>
  upload.single("image")(req, res, (err) => {
    if (err) {
      return res.status(400).send({ error: err.message });
    }
    next();
  });

router.post("/signup", createDoctor);
router.post("/login", loginDoctor);
router.get("/me", ...doctorOnly, getDoctorProfile);
router.get("/stats", ...doctorOnly, getDoctorStats);
router.get("/slots", ...doctorOnly, getOwnDaySlots);
router.get("/get-appointments-count", ...doctorOnly, getTotalAppointments);
router.post(
  "/update-doctor-profile/:doctorId",
  ...doctorOnly,
  uploadImage,
  updateDoctorProfile
);
router.get("/get-all-patients/:doctorId", ...doctorOnly, getPatientsByDoc);
router.post("/appointments/create", ...doctorOnly, createDocAppointment);
router.post("/appointments/create-patient", ...doctorOnly, createPatient);
router.get("/appointments/:doctorId", ...doctorOnly, fetchDoctorAppointments);
router.post("/update-appointment", ...doctorOnly, rescheduleAppointment);
router.post("/cancel-appointment", ...doctorOnly, cancelAppointment);

module.exports = router;
