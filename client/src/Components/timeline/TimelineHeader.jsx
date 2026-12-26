import PropTypes from "prop-types";

const FILTERS = [
  ["all", "Everything"],
  ["visit", "Visits"],
  ["report", "Lab reports"],
];

// The record at a glance, and chips to narrow the list.
const TimelineHeader = ({ counts, filter, onFilter }) => (
  <div className="flex flex-col gap-4">
    <dl className="grid grid-cols-3 gap-2 sm:gap-3 max-w-[560px]">
      {[
        ["Visits", counts.visits, "Visits seen"],
        ["Reports", counts.reports, "Lab reports"],
        ["Flagged", counts.outOfRange, "Flagged results"],
      ].map(([key, value, label]) => (
        <div key={key} className={`rounded-[20px] px-4 py-3 ${key === "Flagged" && value ? "bg-coral text-white" : "bg-white"}`}>
          <dt className={`text-[12.5px] ${key === "Flagged" && value ? "text-white/85" : "text-forest-600"}`}>{label}</dt>
          <dd className="font-display text-[30px] font-bold leading-tight tracking-tight" data-testid={`count-${key.toLowerCase()}`}>
            {value}
          </dd>
        </div>
      ))}
    </dl>
    <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
      {FILTERS.map(([value, label]) => (
        <button
          key={value}
          type="button"
          aria-pressed={filter === value}
          onClick={() => onFilter(value)}
          className={`h-9 px-4 rounded-full text-sm font-semibold ${
            filter === value ? "bg-forest text-white" : "bg-white text-forest hover:bg-sage-200"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  </div>
);

TimelineHeader.propTypes = {
  counts: PropTypes.shape({ visits: PropTypes.number, reports: PropTypes.number, outOfRange: PropTypes.number }).isRequired,
  filter: PropTypes.string.isRequired,
  onFilter: PropTypes.func.isRequired,
};

export default TimelineHeader;
