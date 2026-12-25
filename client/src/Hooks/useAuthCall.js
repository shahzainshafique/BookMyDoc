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

    const regDoctor = async (userData) => {
      dispatch(fetchStart());
      try {
        const { data } = await axios.post(`${url}/api/doctor/signup`, userData);
        console.log(data);
        if (!data.error) {
          dispatch(registerSuccess(data));
          navigate("/otp");
        }
      } catch (error) {
        alert(error.response.data.error);
        dispatch(fetchFail());
        console.log(error);
      }
    };
    const loginDoctor = async (userData) => {
      dispatch(fetchStart());
      try {
        const { data } = await axios.post(`${url}/api/doctor/login`, userData);
        console.log(data);
        if (!data.error) {
          dispatch(loginSuccess(data));
          setCookie("authToken", data.token, data.expiresIn);
          setCookie("userType", data.userType, data.expiresIn);
          navigate("/docdash");
        }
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
        toast.error(body?.error || "Login failed", { position: "top-center" });
        return { error: body?.error || "Login failed" };
      }
    };
    const regPatient = async (userData) => {
      dispatch(fetchStart());
      try {
        const { data } = await axios.post(`${url}/api/patient/signup`, userData);
        console.log(data);
        if (!data.error) {
          dispatch(registerSuccess(data));
        }
        return data;
      } catch (error) {
        console.log(error);
        dispatch(fetchFail());
        return { error: error?.response?.data?.error || "Signup failed" };
      }
    };
    const loginPatient = async (userData) => {
      dispatch(fetchStart());
      try {
        const { data } = await axios.post(`${url}/api/patient/login`, userData);
        console.log(data);
        if (!data.error) {
          dispatch(loginSuccess(data));
          setCookie("authToken", data.token, data.expiresIn);
          setCookie("userType", data.userType, data.expiresIn);
          navigate("/patientdash");
        }
        return data;
      } catch (error) {
        console.log(error);
        alert(error.response.data.error);
        dispatch(fetchFail());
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
        console.log(otpData);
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
