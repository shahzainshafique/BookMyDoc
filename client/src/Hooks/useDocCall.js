import axios from "axios";
import { useMemo } from "react";
import { useSelector } from "react-redux";
import { localDayKey } from "../Helpers/dates";

const useDocCall = () => {
  const url = import.meta.env.VITE_BACKEND_URL;
  const doctorId = useSelector((state) => state.auth.doctorId);
  const { token } = useSelector((state) => state.auth);
  return useMemo(() => {
    // This doctor's half-hour slots on one day. `ignore` frees an appointment's own slot.
    const getSlots = async (date, ignore) => {
      try {
        const params = new URLSearchParams({ date });
        if (ignore) params.set("ignore", ignore);
        const { data } = await axios.get(`${url}/api/doctor/slots?${params}`, {
          headers: { Authorization: token },
        });
        return data;
      } catch (error) {
        console.log(error);
        return { error: error?.response?.data?.error || "Couldn't load times" };
      }
    };
    // Appointments between two day keys, both included. Never throws.
    const getAppointmentsBetween = async (from, to) => {
      try {
        const params = new URLSearchParams({ from, to });
        const { data } = await axios.get(
          `${url}/api/doctor/appointments/${doctorId}?${params}`,
          { headers: { Authorization: token } }
        );
        return { appointments: data.appointments || [] };
      } catch (error) {
        return {
          appointments: [],
          error: error?.response?.data?.error || error?.response?.data?.message || "Couldn't load appointments",
        };
      }
    };
    // Every appointment this doctor has. Never throws.
    const getAllAppointments = async () => {
      try {
        const { data } = await axios.get(`${url}/api/doctor/appointments/${doctorId}`, {
          headers: { Authorization: token },
        });
        return { appointments: data.appointments || [] };
      } catch (error) {
        return {
          appointments: [],
          error: error?.response?.data?.error || error?.response?.data?.message || "Couldn't load appointments",
        };
      }
    };
    const cancelAppointment = async (body) => {
      try {
        console.log("t", token);
        const { data } = await axios.post(
          `${url}/api/doctor/cancel-appointment`,
          body,
          {
            headers: {
              Authorization: token,
            },
          }
        );
        console.log(data);
        return data;
      } catch (error) {
        console.log(error);
      }
    };
    const rescheduleAppointment = async (body) => {
      try {
        console.log("t", token);
        const { data } = await axios.post(
          `${url}/api/doctor/update-appointment`,
          body,
          {
            headers: {
              Authorization: token,
            },
          }
        );
        return data;
      } catch (error) {
        console.log(error);
        return { error: error?.response?.data?.error || "Reschedule failed" };
      }
    };
    const createAppointment = async (body) => {
      try {
        const { data } = await axios.post(
          `${url}/api/doctor/appointments/create`,
          body,
          {
            headers: {
              Authorization: token,
            },
          }
        );
        return data;
      } catch (error) {
        console.log(error);
        return { error: error?.response?.data?.error || "Booking failed" };
      }
    };
    const addPatient = async (userData) => {
      try {
        const { data } = await axios.post(`${url}/api/doctor/appointments/create-patient`, userData, {
          headers: { Authorization: token },
        });
        return data;
      } catch (error) {
        return { error: error?.response?.data?.error || "Couldn't add the patient" };
      }
    };
    // The doctor's patients, or [] when they can't be loaded.
    const getPatients = async (doctorId) => {
      try {
        const { data } = await axios.get(`${url}/api/doctor/get-all-patients/${doctorId}`, {
          headers: { Authorization: token },
        });
        return Array.isArray(data) ? data : data?.patients || [];
      } catch (error) {
        return [];
      }
    };
    const updateDoctor = async (docData) => {
      try {
        console.log("doctorId", doctorId);
        const { data } = await axios.post(
          `${url}/api/doctor/update-doctor-profile/${doctorId}`,
          docData,
          {
            headers: {
              Authorization: token,
              "Content-Type": "multipart/form-data", // Required for file uploads
            },
          }
        );
        return data;
      } catch (error) {
        console.error("Error updating doctor profile:", error);
        throw error;
      }
    }
    const getProfile = async () => {
      const { data } = await axios.get(`${url}/api/doctor/me`, {
        headers: { Authorization: token },
      });
      return data.doctor;
    };
    const getStats = async () => {
      const { data } = await axios.get(
        `${url}/api/doctor/stats?date=${localDayKey()}`,
        { headers: { Authorization: token } }
      );
      return data;
    };
    return { getSlots, getAppointmentsBetween, getAllAppointments, getProfile, getStats, cancelAppointment, rescheduleAppointment, createAppointment, addPatient,getPatients, updateDoctor  };
  }, [url, doctorId, token]);

};



export default useDocCall;
