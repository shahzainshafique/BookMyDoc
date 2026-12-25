const express = require("express");
const {
  createPatient,
  loginPatient,
  bookAppointment,
  cancelAppointment,
  reScheduleAppointment,
  getPatientAppointments,
} = require("../controller/patient.controller");
const { getAllDoctors, getDoctorDaySlots } = require("../controller/doctor.controller");
const { verifyToken, requireRole } = require("../middleware/auth");

const router = express.Router();
const patientOnly = [verifyToken, requireRole("patient")];

router.post("/signup", createPatient);
router.post("/login", loginPatient);
router.get("/doctors", ...patientOnly, getAllDoctors);
router.get("/doctors/:doctorId/slots", ...patientOnly, getDoctorDaySlots);
router.post("/book-appointment", ...patientOnly, bookAppointment);
router.post("/cancel-appointment", ...patientOnly, cancelAppointment);
router.get("/get-appointments", ...patientOnly, getPatientAppointments);
router.post("/update-appointment", ...patientOnly, reScheduleAppointment);

module.exports = router;
