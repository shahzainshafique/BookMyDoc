import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PatientShell from "../../../Components/dashboard/patient/workspace/PatientShell";
import Timeline from "../../../Components/timeline/Timeline";
import TimelineHeader from "../../../Components/timeline/TimelineHeader";
import useTimeline from "../../../Hooks/useTimeline";
import { localDayKey } from "../../../Helpers/dates";
import { onlyType, recordCounts, splitTimeline } from "../../../Helpers/timeline";

const nowHHMM = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

// The patient's visits and lab reports on one page, newest first.
const HealthTimeline = () => {
  const { data, error, reload } = useTimeline();
  const [filter, setFilter] = useState("all");

  const events = data?.events;
  const split = useMemo(
    () => (events ? splitTimeline(onlyType(events, filter), localDayKey(), nowHHMM()) : null),
    [events, filter]
  );

  return (
    <PatientShell>
      <header className="flex flex-col gap-5">
        <div>
          <h1 className="font-display text-4xl sm:text-[44px] font-bold tracking-[-0.04em] leading-none">My health</h1>
          <p className="mt-2 text-[15px] text-forest-600 max-w-[60ch]">
            Your visits and lab reports in one place, newest first.
          </p>
        </div>
        {events && events.length > 0 && <TimelineHeader counts={recordCounts(events)} filter={filter} onFilter={setFilter} />}
      </header>

      <div className="mt-8 max-w-[760px]">
        {error && (
          <div role="alert" className="rounded-[22px] bg-coral-100 p-5 flex flex-wrap items-center justify-between gap-3">
            <p>{error}</p>
            <button type="button" onClick={reload} className="h-10 px-5 rounded-full bg-forest text-white text-sm font-semibold">
              Try again
            </button>
          </div>
        )}
        {!data && !error && <p className="text-forest-600">Loading your timeline…</p>}
        {events && events.length === 0 && (
          <div className="rounded-[22px] bg-white p-6">
            <p className="font-semibold">Nothing here yet</p>
            <p className="mt-1 text-[15px] text-forest-600">
              Book a visit or add a lab report, and it will show up here.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to="/patientdash" className="h-10 px-5 inline-flex items-center rounded-full bg-coral text-white text-sm font-semibold">
                Find a doctor
              </Link>
              <Link to="/patient/reports" className="h-10 px-5 inline-flex items-center rounded-full bg-sage-200 text-sm font-semibold">
                Add a lab report
              </Link>
            </div>
          </div>
        )}
        {split && events.length > 0 && (
          split.upcoming.length + split.history.length === 0 ? (
            <p className="text-forest-600">Nothing of this kind yet.</p>
          ) : (
            <Timeline
              upcoming={split.upcoming}
              history={split.history}
              role="patient"
              reportHref={(e) => `/patient/reports?report=${e.id}`}
            />
          )
        )}
      </div>
    </PatientShell>
  );
};

export default HealthTimeline;
