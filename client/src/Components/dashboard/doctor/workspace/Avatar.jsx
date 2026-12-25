import PropTypes from "prop-types";
import { initialsOf } from "./format";

const TONES = {
  coral: "bg-coral text-white",
  forest: "bg-forest text-white",
  white: "bg-white text-forest",
  sage: "bg-sage text-forest",
  muted: "bg-sage-100 text-forest-300",
};
const SIZES = {
  sm: "h-6 w-6 text-[10px]",
  md: "h-9 w-9 text-[13px]",
  lg: "h-12 w-12 text-base",
};

// A round initials badge.
const Avatar = ({ name, tone = "sage", size = "md" }) => (
  <span
    aria-hidden="true"
    className={`flex-none rounded-full font-bold flex items-center justify-center ${TONES[tone]} ${SIZES[size]}`}
  >
    {initialsOf(name)}
  </span>
);

Avatar.propTypes = {
  name: PropTypes.string,
  tone: PropTypes.oneOf(Object.keys(TONES)),
  size: PropTypes.oneOf(Object.keys(SIZES)),
};

export default Avatar;
