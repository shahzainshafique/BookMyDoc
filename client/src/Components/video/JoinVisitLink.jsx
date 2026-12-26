import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { RxVideo } from "react-icons/rx";
import useVideoEnabled from "../../Hooks/useVideoEnabled";
import { canJoinToday } from "../../Helpers/visits";
import { localDayKey } from "../../Helpers/dates";

const TONES = {
  coral: "bg-coral text-white hover:bg-coral-600",
  white: "bg-white text-forest hover:bg-sage-100",
  forest: "bg-forest text-white hover:bg-forest-800",
};

// "Join video visit" for an open appointment booked for today. Hidden when
// the server has no video service set up, so the demo never dead-ends.
const JoinVisitLink = ({ appt, role, tone = "coral" }) => {
  const enabled = useVideoEnabled();
  if (!enabled || !appt?.appointmentId || !canJoinToday(appt, localDayKey())) return null;
  return (
    <Link
      to={`/${role}/visit/${encodeURIComponent(appt.appointmentId)}`}
      className={`h-10 px-4 inline-flex items-center gap-2 rounded-full text-sm font-semibold whitespace-nowrap ${TONES[tone]}`}
    >
      <RxVideo aria-hidden="true" className="h-4 w-4" />
      Join video visit
    </Link>
  );
};

JoinVisitLink.propTypes = {
  appt: PropTypes.shape({ appointmentId: PropTypes.string }).isRequired,
  role: PropTypes.oneOf(["patient", "doctor"]).isRequired,
  tone: PropTypes.oneOf(["coral", "white", "forest"]),
};

export default JoinVisitLink;
