import PropTypes from "prop-types";

// A small coral count after a nav link's name; hidden at zero.
const UnreadBadge = ({ count, active }) =>
  count > 0 ? (
    <span
      className={`ml-auto min-w-[22px] h-[22px] px-1.5 inline-flex items-center justify-center rounded-full text-[12px] font-bold tabular-nums ${
        active ? "bg-white text-coral-600" : "bg-coral text-white"
      }`}
      data-testid="unread-badge"
    >
      <span className="sr-only">, </span>
      {count > 99 ? "99+" : count}
      <span className="sr-only"> unread</span>
    </span>
  ) : null;

UnreadBadge.propTypes = { count: PropTypes.number.isRequired, active: PropTypes.bool };

export default UnreadBadge;
