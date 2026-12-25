import axios from "axios";
import { useMemo } from "react";

import {
  fetchFail,
  fetchStart,
  loginSuccess,
  registerSuccess,
} from "../Features/authSlice";
import { setCookie } from "../Helpers/cookies";
import { useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { toast } from "react-toastify";

const url = import.meta.env.VITE_BACKEND_URL;

const useAuthCall = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  return useMemo(() => {

    // Every call below returns the server's data, or { error } with a message
    // the form can show. None of them pop up alerts of their own.
    const regDoctor = async (userData) => {
      dispatch(fetchStart());
      try {
        const { data } = await axios.post(`${url}/api/doctor/signup`, userData);
        dispatch(registerSuccess(data));
        navigate("/otp");
        return data;
      } catch (error) {
        dispatch(fetchFail());
        return { error: error?.response?.data?.error || "Couldn't create your account. Try again." };
      }
    };
    const loginDoctor = async (userData) => {
      dispatch(fetchStart());
      try {
        const { data } = await axios.post(`${url}/api/doctor/login`, userData);
        dispatch(loginSuccess(data));
        setCookie("authToken", data.token, data.expiresIn);
        setCookie("userType", data.userType, data.expiresIn);
        navigate("/docdash");
        return data;
      } catch (error) {
        const body = error?.response?.data;
        dispatch(fetchFail());
        // Unverified doctors go to the code screen instead of an error.
        if (body?.needsVerification) {
          dispatch(registerSuccess({ email: body.email }));
          toast.info("Please verify your email to continue.", { position: "top-center" });
          navigate("/otp");
          return body;
        }
        return { error: body?.error || "Couldn't sign you in. Try again." };
      }
    };
    const regPatient = async (userData) => {
      dispatch(fetchStart());
      try {
        const { data } = await axios.post(`${url}/api/patient/signup`, userData);
        dispatch(registerSuccess(data));
        return data;
      } catch (error) {
        dispatch(fetchFail());
        return { error: error?.response?.data?.error || "Couldn't create your account. Try again." };
      }
    };
    const loginPatient = async (userData) => {
      dispatch(fetchStart());
      try {
        const { data } = await axios.post(`${url}/api/patient/login`, userData);
        dispatch(loginSuccess(data));
        setCookie("authToken", data.token, data.expiresIn);
        setCookie("userType", data.userType, data.expiresIn);
        navigate("/patientdash");
        return data;
      } catch (error) {
        dispatch(fetchFail());
        return { error: error?.response?.data?.error || "Couldn't sign you in. Try again." };
      }
    };

    const reqOTP = async (userData) => {
      try {
        const { data } = await axios.post(`${url}/api/otp/request-otp`, userData);
        return data;
      } catch (error) {
        return { error: error?.response?.data?.error || "Couldn't send the code" };
      }
    };

    const verifyOtp = async (otpData) => {
      try {
        await axios.post(`${url}/api/otp/verify-otp`, otpData);
        toast.success("Email verified. You can log in now.", { position: "top-center" });
        navigate("/logindoc");
        return true;
      } catch (error) {
        toast.error(error?.response?.data?.error || "Verification failed", {
          position: "top-center",
        });
        return false;
      }
    };
    // Signs in to a seeded demo account in one click.
    const demoLogin = async (role) => {
      dispatch(fetchStart());
      try {
        const { data } = await axios.post(`${url}/api/demo/login`, { role });
        dispatch(loginSuccess(data));
        setCookie("authToken", data.token, data.expiresIn);
        setCookie("userType", data.userType, data.expiresIn);
        navigate(role === "doctor" ? "/docdash" : "/patientdash");
        return data;
      } catch (error) {
        dispatch(fetchFail());
        if (error?.response?.status === 404) {
          toast.info("The demo isn't available on this server.", { position: "top-center" });
        } else {
          toast.error(error?.response?.data?.error || "Could not open the demo", { position: "top-center" });
        }
        return { error: true };
      }
    };
    return {
      demoLogin,
      regDoctor,
      loginDoctor,
      regPatient,
      loginPatient,
      reqOTP,
      verifyOtp,
    };
  }, [dispatch, navigate]);
};

export default useAuthCall;
