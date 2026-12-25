import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { localDayKey } from "../../Helpers/dates";

const nowHHMM = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

// A date, then the doctor's open half-hour slots that day. Taken slots are
// shown but can't be picked; today's slots that have already passed are hidden.
// value: { date: "YYYY-MM-DD", time: "HH:MM" | "" }
const SlotPicker = ({ loadSlots, value, onChange, initialDate, refreshKey = 0 }) => {
  const today = localDayKey();
  const [slots, setSlots] = useState([]);
  const [status, setStatus] = useState("idle"); // idle | loading | ready | error
  const [error, setError] = useState("");

  const date = value.date;

  useEffect(() => {
    if (!date) return undefined;
    let cancelled = false;
    setStatus("loading");
    loadSlots(date).then((res) => {
      if (cancelled) return;
      if (res?.error) {
        setError(res.error);
        setStatus("error");
        return;
      }
      setSlots(res?.slots || []);
      setStatus("ready");
    });
    return () => {
      cancelled = true;
    };
    // loadSlots is recreated by its hook on every render; reload when the day
    // changes or the caller bumps refreshKey (after a booking or a "taken" error).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, refreshKey]);

  useEffect(() => {
    if (!value.date && initialDate) onChange({ date: initialDate, time: "" });
    // Only fills the first day in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visible = date === today ? slots.filter((s) => s.time > nowHHMM()) : slots;

  return (
    <div className="space-y-3" data-testid="slot-picker">
      <label className="block text-sm font-semibold text-forest">
        Date
        <input
          type="date"
          min={today}
          value={date}
          onChange={(e) => onChange({ date: e.target.value, time: "" })}
          className="mt-1.5 block w-full h-12 px-4 rounded-2xl bg-sage-50 ring-1 ring-inset ring-sage-300 text-forest text-[15px] focus:outline-none focus:ring-2 focus:ring-forest"
          data-testid="slot-date"
        />
      </label>

      {date && (
        <div>
          <p className="mb-2 text-sm font-semibold text-forest">Time</p>
          {status === "loading" && <p className="text-sm text-forest-400">Loading times…</p>}
          {status === "error" && <p className="text-sm text-coral-600" role="alert">{error}</p>}
          {status === "ready" && visible.length === 0 && (
            <p className="text-sm text-forest-400" data-testid="no-slots">
              No open times on this day. Try another date.
            </p>
          )}
          {status === "ready" && visible.length > 0 && (
            <div className="grid grid-cols-4 gap-2">
              {visible.map((slot) => {
                const selected = value.time === slot.time;
                return (
                  <button
                    key={slot.time}
                    type="button"
                    disabled={!slot.available}
                    onClick={() => onChange({ date, time: slot.time })}
                    aria-pressed={selected}
                    title={slot.available ? "" : "Already booked"}
                    data-testid={`slot-${slot.time}`}
                    className={`h-10 rounded-full text-sm font-medium tabular-nums transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral ${
                      selected
                        ? "bg-forest text-white"
                        : slot.available
                        ? "bg-white text-forest ring-1 ring-inset ring-sage-300 hover:ring-forest"
                        : "bg-sage-50 text-forest-300 line-through cursor-not-allowed"
                    }`}
                  >
                    {slot.time}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

SlotPicker.propTypes = {
  loadSlots: PropTypes.func.isRequired,
  value: PropTypes.shape({ date: PropTypes.string, time: PropTypes.string }).isRequired,
  onChange: PropTypes.func.isRequired,
  initialDate: PropTypes.string,
  refreshKey: PropTypes.number,
};

export default SlotPicker;
