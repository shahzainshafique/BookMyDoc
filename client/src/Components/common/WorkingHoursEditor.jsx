import PropTypes from "prop-types";
import { WEEK, HALF_HOURS, hoursProblem } from "../../Helpers/hours";

const selectClass =
  "bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg p-1.5 disabled:opacity-40";

// One row per weekday: open or closed, and from-to times in 30-minute steps.
const WorkingHoursEditor = ({ value, onChange }) => {
  const byDay = Object.fromEntries(value.map((s) => [s.dayOfWeek, s]));

  const update = (day, patch) => {
    const current = byDay[day] || { dayOfWeek: day, startTime: "09:00", endTime: "17:00" };
    const next = { ...byDay, [day]: { ...current, ...patch } };
    if (patch.open === false) delete next[day];
    onChange(
      WEEK.filter((d) => next[d]).map((d) => {
        const { dayOfWeek, startTime, endTime } = next[d];
        return { dayOfWeek, startTime, endTime };
      })
    );
  };

  const problem = hoursProblem(value);

  return (
    <fieldset className="w-full space-y-2" data-testid="hours-editor">
      <legend className="block mb-2 text-sm font-medium text-gray-900">Working hours</legend>
      {WEEK.map((day) => {
        const slot = byDay[day];
        return (
          <div key={day} className="flex items-center gap-3 text-sm">
            <label className="flex items-center gap-2 w-32">
              <input
                type="checkbox"
                checked={Boolean(slot)}
                onChange={(e) => update(day, { open: e.target.checked })}
                aria-label={`Open on ${day}`}
              />
              {day}
            </label>
            <select
              className={selectClass}
              disabled={!slot}
              value={slot ? slot.startTime : "09:00"}
              onChange={(e) => update(day, { startTime: e.target.value })}
              aria-label={`${day} start`}
            >
              {HALF_HOURS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <span className="text-gray-500">to</span>
            <select
              className={selectClass}
              disabled={!slot}
              value={slot ? slot.endTime : "17:00"}
              onChange={(e) => update(day, { endTime: e.target.value })}
              aria-label={`${day} end`}
            >
              {HALF_HOURS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
        );
      })}
      {problem && <p className="text-sm text-red-600">{problem}</p>}
    </fieldset>
  );
};

WorkingHoursEditor.propTypes = {
  value: PropTypes.arrayOf(
    PropTypes.shape({
      dayOfWeek: PropTypes.string.isRequired,
      startTime: PropTypes.string.isRequired,
      endTime: PropTypes.string.isRequired,
    })
  ).isRequired,
  onChange: PropTypes.func.isRequired,
};

export default WorkingHoursEditor;
