import { useState } from "react";
import PropTypes from "prop-types";

// Vertical bars, one series. `highlight` marks one bar in coral (e.g. today).
// Hovering or focusing a bar shows its value; the values are also listed for
// screen readers.
const BarChart = ({ data, highlight = -1, height = 120, unit = "visits", label, showValues = false }) => {
  const [active, setActive] = useState(-1);
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <figure className="m-0">
      <div className="relative flex items-end gap-2" style={{ height }} role="list" aria-label={label}>
        {data.map((d, i) => {
          const pct = (d.value / max) * 100;
          const on = active === i;
          return (
            <div
              key={d.key ?? d.label}
              role="listitem"
              tabIndex={0}
              aria-label={`${d.title ?? d.label}: ${d.value} ${unit}`}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(-1)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(-1)}
              className="relative flex-1 h-full flex items-end rounded-lg outline-none group focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2"
            >
              {showValues && !on && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 right-0 text-center text-[11px] font-semibold text-forest-600"
                  style={{ bottom: `calc(max(${pct}%, 6px) + 4px)` }}
                >
                  {d.value}
                </span>
              )}
              <div
                className={`w-full rounded-lg transition-colors ${
                  i === highlight ? "bg-coral" : on ? "bg-forest-600" : "bg-sage-300 group-focus-visible:bg-forest-600"
                }`}
                style={{ height: `max(${pct}%, 6px)` }}
              />
              {on && (
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 whitespace-nowrap rounded-xl bg-forest text-white text-xs font-medium px-2.5 py-1.5 z-10">
                  {d.title ?? d.label}: <span className="font-semibold">{d.value}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="flex gap-2 mt-2" aria-hidden="true">
        {data.map((d) => (
          <span key={d.key ?? d.label} className="flex-1 text-center text-[11px] text-forest-400">
            {d.label}
          </span>
        ))}
      </div>
    </figure>
  );
};

BarChart.propTypes = {
  data: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string,
      label: PropTypes.string.isRequired,
      title: PropTypes.string,
      value: PropTypes.number.isRequired,
    })
  ).isRequired,
  highlight: PropTypes.number,
  height: PropTypes.number,
  unit: PropTypes.string,
  label: PropTypes.string.isRequired,
  showValues: PropTypes.bool,
};

export default BarChart;
