import PropTypes from "prop-types";
import { STATUS_LABEL } from "./format";

const STYLES = {
  booked: "bg-forest text-white",
  seen: "bg-sage-200 text-forest-600",
  cancelled: "bg-white text-forest-400 ring-1 ring-inset ring-sage-300 line-through",
};

const StatusChip = ({ kind }) => (
  <span className={`inline-flex items-center h-7 px-3 rounded-full text-xs font-semibold ${STYLES[kind]}`}>
    {STATUS_LABEL[kind]}
  </span>
);

StatusChip.propTypes = {
  kind: PropTypes.oneOf(["booked", "seen", "cancelled"]).isRequired,
};

export default StatusChip;
