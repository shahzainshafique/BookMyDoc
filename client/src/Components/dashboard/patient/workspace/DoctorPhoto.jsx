import { useState } from "react";
import PropTypes from "prop-types";
import { initialsOf } from "../../doctor/workspace/format";

const url = import.meta.env.VITE_BACKEND_URL;

// The doctor's photo, or their initials on sage when there is none or it fails to load.
const DoctorPhoto = ({ doctor, className = "h-16 w-16" }) => {
  const [failed, setFailed] = useState(false);
  const name = `${doctor.firstname || ""} ${doctor.lastname || ""}`.trim();
  if (doctor.profileImage && !failed) {
    return (
      <img
        src={`${url}/${doctor.profileImage}`}
        alt=""
        onError={() => setFailed(true)}
        className={`flex-none rounded-[20px] object-cover bg-sage ${className}`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`flex-none rounded-[20px] bg-sage text-forest font-display text-xl font-bold flex items-center justify-center ${className}`}
    >
      {initialsOf(name)}
    </span>
  );
};

DoctorPhoto.propTypes = {
  doctor: PropTypes.shape({
    firstname: PropTypes.string,
    lastname: PropTypes.string,
    profileImage: PropTypes.string,
  }).isRequired,
  className: PropTypes.string,
};

export default DoctorPhoto;
