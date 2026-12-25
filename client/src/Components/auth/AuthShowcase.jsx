import PropTypes from "prop-types";

// A small, static picture of what each side of the app looks like, drawn
// with the same pieces the app uses.

const SLOTS = [
  { time: "09:00", state: "taken" },
  { time: "09:30", state: "open" },
  { time: "10:00", state: "picked" },
  { time: "10:30", state: "open" },
  { time: "11:00", state: "taken" },
  { time: "11:30", state: "open" },
];

export const PatientPreview = () => (
  <div className="flex flex-col gap-3" aria-hidden="true">
    <div className="rounded-[24px] bg-coral p-5 flex items-center gap-4 max-w-[340px]">
      <div className="h-[72px] w-[64px] rounded-[18px] bg-white/20 flex flex-col items-center justify-center">
        <span className="text-[11px] text-white/85">Mon</span>
        <span className="font-display text-[26px] font-bold leading-none">28</span>
        <span className="text-[11px] text-white/85">Dec</span>
      </div>
      <div>
        <div className="text-[12.5px] text-white/85">Your next visit</div>
        <div className="font-display text-xl font-bold leading-tight">Dr. James Okafor</div>
        <div className="text-[13px] text-white/90">Dermatology, 10:00</div>
      </div>
    </div>
    <div className="rounded-[24px] bg-forest-800 p-4 max-w-[340px] ml-8">
      <div className="text-[12.5px] text-forest-200 mb-3">Open times on Monday</div>
      <div className="grid grid-cols-3 gap-2">
        {SLOTS.map(({ time, state }) => (
          <span
            key={time}
            className={`h-9 rounded-full text-[13px] font-medium flex items-center justify-center tabular-nums ${
              state === "picked"
                ? "bg-coral text-white"
                : state === "open"
                ? "bg-white/10 text-white ring-1 ring-inset ring-white/20"
                : "text-forest-400 line-through"
            }`}
          >
            {time}
          </span>
        ))}
      </div>
    </div>
  </div>
);

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const EVENTS = [
  { day: 0, row: 0, name: "Hannah S." },
  { day: 1, row: 2, name: "Bilal A." },
  { day: 2, row: 1, name: "Grace N.", today: true },
  { day: 2, row: 3, name: "Lucas F.", today: true },
  { day: 4, row: 2, name: "Zara H." },
];

export const DoctorPreview = () => (
  <div className="rounded-[24px] bg-forest-800 p-4 max-w-[380px]" aria-hidden="true">
    <div className="flex items-baseline justify-between mb-3">
      <span className="text-[12.5px] text-forest-200">This week</span>
      <span className="text-[12.5px] text-coral-300 font-semibold">5 booked</span>
    </div>
    <div className="grid grid-cols-5 gap-1.5">
      {DAYS.map((d, i) => (
        <span
          key={d}
          className={`h-8 rounded-xl text-[12px] font-semibold flex items-center justify-center ${
            i === 2 ? "bg-white text-forest" : "text-forest-200"
          }`}
        >
          {d}
        </span>
      ))}
      {Array.from({ length: 4 }, (_, row) =>
        DAYS.map((d, day) => {
          const ev = EVENTS.find((e) => e.day === day && e.row === row);
          return (
            <span
              key={`${d}-${row}`}
              className={`h-11 rounded-xl text-[11px] font-semibold px-1.5 flex items-center ${
                ev ? (ev.today ? "bg-coral text-white" : "bg-white/10 text-white") : day === 2 ? "bg-white/5" : ""
              }`}
            >
              {ev?.name}
            </span>
          );
        })
      )}
    </div>
  </div>
);

const COPY = {
  patient: {
    title: "See a doctor this week, not next month.",
    body: "Browse specialists, see the half-hour slots that are really open, and book without a phone call.",
  },
  doctor: {
    title: "Your week, laid out before it starts.",
    body: "Set your hours once. Patients book the gaps, and your calendar and numbers keep themselves up to date.",
  },
};

const AuthShowcase = ({ role }) => (
  <div className="flex flex-col gap-8">
    <div>
      <h2 className="font-display text-[40px] xl:text-[46px] font-bold tracking-[-0.045em] leading-[1.02] max-w-[440px]">
        {COPY[role].title}
      </h2>
      <p className="mt-4 text-[15.5px] text-forest-200 max-w-[400px] leading-relaxed">{COPY[role].body}</p>
    </div>
    {role === "doctor" ? <DoctorPreview /> : <PatientPreview />}
  </div>
);

AuthShowcase.propTypes = { role: PropTypes.oneOf(["doctor", "patient"]).isRequired };

export default AuthShowcase;
