import { useId, useState } from "react";
import PropTypes from "prop-types";
import Avatar from "./Avatar";

const fullName = (p) => `${p.firstname} ${p.lastname}`;

// Type to find one of the doctor's patients. Arrow keys move through the
// matches, Enter picks one, Escape closes the list.
const PatientPicker = ({ patients, value, onChange, error, onAddNew }) => {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const inputId = useId();

  const q = query.trim().toLowerCase();
  const matches = q ? patients.filter((p) => fullName(p).toLowerCase().includes(q)).slice(0, 6) : patients.slice(0, 6);

  const choose = (patient) => {
    onChange(patient);
    setQuery("");
    setOpen(false);
  };

  if (value) {
    return (
      <div>
        <p className="mb-1.5 text-sm font-semibold">Patient</p>
        <div className="flex items-center gap-3 rounded-2xl bg-sage-50 ring-1 ring-inset ring-sage-300 px-3 py-2.5">
          <Avatar name={fullName(value)} tone="coral" size="md" />
          <div className="flex-1 min-w-0">
            <div className="font-semibold truncate">{fullName(value)}</div>
            {value.phonenumber && <div className="text-[13px] text-forest-400">{value.phonenumber}</div>}
          </div>
          <button
            type="button"
            onClick={() => onChange(null)}
            className="h-9 px-4 rounded-full bg-white text-sm font-semibold hover:bg-sage-100"
          >
            Change
          </button>
        </div>
      </div>
    );
  }

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, matches.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && open && matches[active]) {
      e.preventDefault();
      choose(matches[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      <div className="flex items-end justify-between mb-1.5">
        <label htmlFor={inputId} className="text-sm font-semibold">
          Patient
        </label>
        <button type="button" onClick={onAddNew} className="text-[13.5px] font-semibold underline underline-offset-4 decoration-coral">
          Add a walk-in
        </button>
      </div>
      <input
        id={inputId}
        type="text"
        role="combobox"
        aria-expanded={open && matches.length > 0}
        aria-controls={listId}
        aria-activedescendant={open && matches[active] ? `${listId}-${active}` : undefined}
        aria-invalid={!!error}
        autoComplete="off"
        value={query}
        placeholder={patients.length ? "Type a name" : "No patients yet. Add a walk-in."}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={onKeyDown}
        className="block w-full h-12 px-4 rounded-2xl bg-sage-50 ring-1 ring-inset ring-sage-300 text-[15px] placeholder:text-forest-300 focus:outline-none focus:ring-2 focus:ring-forest"
      />
      {open && matches.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-2 w-full rounded-2xl bg-white p-1.5 shadow-[0_18px_40px_-12px_rgba(16,36,29,0.35)] ring-1 ring-sage-200"
        >
          {matches.map((p, i) => (
            <li
              key={p._id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(p);
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex items-center gap-3 px-3 py-2 rounded-xl cursor-pointer ${i === active ? "bg-sage-100" : ""}`}
            >
              <Avatar name={fullName(p)} tone="sage" size="sm" />
              <span className="flex-1 font-medium">{fullName(p)}</span>
              {p.phonenumber && <span className="text-[13px] text-forest-400">{p.phonenumber}</span>}
            </li>
          ))}
        </ul>
      )}
      {open && q && matches.length === 0 && (
        <p className="mt-2 text-sm text-forest-400">No patient called “{query.trim()}”. Add them as a walk-in.</p>
      )}
      {error && <p className="mt-1 text-xs text-coral-600">{error}</p>}
    </div>
  );
};

PatientPicker.propTypes = {
  patients: PropTypes.arrayOf(
    PropTypes.shape({ _id: PropTypes.string, firstname: PropTypes.string, lastname: PropTypes.string, phonenumber: PropTypes.string })
  ).isRequired,
  value: PropTypes.shape({ _id: PropTypes.string, firstname: PropTypes.string, lastname: PropTypes.string, phonenumber: PropTypes.string }),
  onChange: PropTypes.func.isRequired,
  error: PropTypes.string,
  onAddNew: PropTypes.func.isRequired,
};

export default PatientPicker;
