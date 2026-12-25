import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { getCookie } from "../Helpers/cookies";

const HOME = { doctor: "/docdash", patient: "/patientdash" };

// Sends someone who is already signed in as `role` straight to their home page.
const useRedirectIfSignedIn = (role) => {
  const navigate = useNavigate();
  const token = useSelector((state) => state.auth.token);

  useEffect(() => {
    if (token && getCookie("authToken") && getCookie("userType") === role) {
      navigate(HOME[role], { replace: true });
    }
  }, [navigate, role, token]);
};

export default useRedirectIfSignedIn;
