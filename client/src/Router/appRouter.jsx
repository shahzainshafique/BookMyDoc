import { lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import RegisterDoctor from "../Pages/auth/doctor/RegisterDoctor";
import Landing from "../Pages/landing/landing";
import LoginDoc from "../Pages/auth/doctor/LoginDoc";
import Otp from "../Pages/auth/doctor/Otp";
import ProtectedRoute from "./ProtectedRoute";
import DoctorDashboard from "../Pages/dashboard/doctor/doctorDashboard";
import RegisterPatient from "../Pages/auth/patient/RegisterPatient";
import LoginPatient from "../Pages/auth/patient/LoginPatient";
import AddAppointment from "../Pages/dashboard/doctor/AddAppointment";
import { ToastContainer } from "react-toastify";
import Profile from "../Pages/dashboard/doctor/Profile";
import PatientDashboard from "../Pages/dashboard/patient/PatientDashboard";
import MyAppointments from "../Pages/dashboard/patient/MyAppointments";
import Calendar from "../Pages/dashboard/doctor/Calendar";
import Statistics from "../Pages/dashboard/doctor/Statistics";
import LabReports from "../Pages/dashboard/patient/LabReports";
import DoctorLabReports from "../Pages/dashboard/doctor/LabReports";
import HealthTimeline from "../Pages/dashboard/patient/HealthTimeline";
import PatientRecords from "../Pages/dashboard/doctor/PatientRecords";
import SymptomChecker from "../Pages/dashboard/patient/SymptomChecker";
import DoctorVisitNotes from "../Pages/visit/DoctorVisitNotes";
import PatientMessages from "../Pages/dashboard/patient/Messages";
import DoctorMessages from "../Pages/dashboard/doctor/Messages";
import PatientVisitNotes from "../Pages/visit/PatientVisitNotes";

// The video call pulls in LiveKit, so it loads only when a visit is opened.
const VideoVisit = lazy(() => import("../Pages/visit/VideoVisit"));
const visitFallback = <div className="min-h-screen bg-forest" />;

const AppRouter = () => {
  return (
    <>
    <ToastContainer />
    <Router>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/regdoc" element={<RegisterDoctor />} />
        <Route path="/logindoc" element={<LoginDoc />} />
        <Route path="/otp" element={<Otp />} />
        <Route path="/patient/signup" element={<RegisterPatient />} />
        <Route path="/patient/login" element={<LoginPatient />} />
        <Route
          path="/docdash"
          element={
            <ProtectedRoute redirectUrl={"/logindoc"} allowedUser={"doctor"}>
              <DoctorDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/addappointment"
          element={
            <ProtectedRoute redirectUrl={"/logindoc"} allowedUser={"doctor"}>
              <AddAppointment />
            </ProtectedRoute>
          }
        />
        <Route
          path="/doctor/calendar"
          element={
            <ProtectedRoute redirectUrl={"/logindoc"} allowedUser={"doctor"}>
              <Calendar />
            </ProtectedRoute>
          }
        />
        <Route
          path="/doctor/statistics"
          element={
            <ProtectedRoute redirectUrl={"/logindoc"} allowedUser={"doctor"}>
              <Statistics />
            </ProtectedRoute>
          }
        />
        <Route
          path="/doctor/patients"
          element={
            <ProtectedRoute redirectUrl={"/logindoc"} allowedUser={"doctor"}>
              <PatientRecords />
            </ProtectedRoute>
          }
        />
        <Route
          path="/doctor/reports"
          element={
            <ProtectedRoute redirectUrl={"/logindoc"} allowedUser={"doctor"}>
              <DoctorLabReports />
            </ProtectedRoute>
          }
        />
        <Route
          path="/doctor/profile"
          element={
            <ProtectedRoute redirectUrl={"/logindoc"} allowedUser={"doctor"}>
              <Profile />
            </ProtectedRoute>
          }
        />
        <Route
          path="/patientdash"
          element={
            <ProtectedRoute
              redirectUrl={"/patient/login"}
              allowedUser={"patient"}
            >
              <PatientDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/patient/appointments"
          element={
            <ProtectedRoute
              redirectUrl={"/patient/login"}
              allowedUser={"patient"}
            >
              <MyAppointments />
            </ProtectedRoute>
          }
        />
        <Route
          path="/patient/symptoms"
          element={
            <ProtectedRoute
              redirectUrl={"/patient/login"}
              allowedUser={"patient"}
            >
              <SymptomChecker />
            </ProtectedRoute>
          }
        />
        <Route
          path="/patient/timeline"
          element={
            <ProtectedRoute
              redirectUrl={"/patient/login"}
              allowedUser={"patient"}
            >
              <HealthTimeline />
            </ProtectedRoute>
          }
        />
        <Route
          path="/patient/reports"
          element={
            <ProtectedRoute
              redirectUrl={"/patient/login"}
              allowedUser={"patient"}
            >
              <LabReports />
            </ProtectedRoute>
          }
        />
        <Route
          path="/patient/messages"
          element={
            <ProtectedRoute redirectUrl={"/patient/login"} allowedUser={"patient"}>
              <PatientMessages />
            </ProtectedRoute>
          }
        />
        <Route
          path="/doctor/messages"
          element={
            <ProtectedRoute redirectUrl={"/logindoc"} allowedUser={"doctor"}>
              <DoctorMessages />
            </ProtectedRoute>
          }
        />
        <Route
          path="/doctor/visit/:appointmentId/notes"
          element={
            <ProtectedRoute redirectUrl={"/logindoc"} allowedUser={"doctor"}>
              <DoctorVisitNotes />
            </ProtectedRoute>
          }
        />
        <Route
          path="/patient/visit/:appointmentId/notes"
          element={
            <ProtectedRoute redirectUrl={"/patient/login"} allowedUser={"patient"}>
              <PatientVisitNotes />
            </ProtectedRoute>
          }
        />
        <Route
          path="/doctor/visit/:appointmentId"
          element={
            <ProtectedRoute redirectUrl={"/logindoc"} allowedUser={"doctor"}>
              <Suspense fallback={visitFallback}>
                <VideoVisit role="doctor" />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route
          path="/patient/visit/:appointmentId"
          element={
            <ProtectedRoute redirectUrl={"/patient/login"} allowedUser={"patient"}>
              <Suspense fallback={visitFallback}>
                <VideoVisit role="patient" />
              </Suspense>
            </ProtectedRoute>
          }
        />
      </Routes>
    </Router>
    </>
  );
};

export default AppRouter;
