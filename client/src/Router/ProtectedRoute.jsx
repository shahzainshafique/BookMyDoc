import PropTypes from "prop-types";
import { Navigate } from "react-router-dom";
import { getCookie } from "../Helpers/cookies";

const ProtectedRoute = ({ children, redirectUrl, allowedUser }) => {
  const token = getCookie("authToken");
  const userType = getCookie("userType");

  return token && userType == allowedUser ? children : <Navigate to = {redirectUrl} />;
};

ProtectedRoute.propTypes = {
  children: PropTypes.node.isRequired,
  redirectUrl: PropTypes.string.isRequired,
  allowedUser: PropTypes.oneOf(["doctor", "patient", "admin"]).isRequired,
};

export default ProtectedRoute;
