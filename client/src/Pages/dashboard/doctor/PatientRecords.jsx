import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { useSearchParams, Link } from "react-router-dom";
import DoctorShell from "../../../Components/dashboard/doctor/workspace/DoctorShell";
import Timeline from "../../../Components/timeline/Timeline";
import TimelineHeader from "../../../Components/timeline/TimelineHeader";
import useTimeline from "../../../Hooks/useTimeline";
import useDocCall from "../../../Hooks/useDocCall";
import { localDayKey } from "../../../Helpers/dates";
import { onlyType, recordCounts, splitTimeline } from "../../../Helpers/timeline";

const fullName = (p) => `${p.firstname} ${p.lastname}`;
const nowHHMM = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

// One patient's record for the doctor: their visits with this doctor and
// all of the patient's lab reports, on one timeline.
const PatientRecords = () => {
  const doctorId = useSelector((state) => state.auth.doctorId);
  const { getPatients } = useDocCall();
  const [params, setParams] = useSearchParams();
  const [patients, setPatients] = useState(null);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    let cancelled = false;
    getPatients(doctorId).then((list) => {
      if (!cancelled) setPatients([...list].sort((a, b) => fullName(a).localeCompare(fullName(b))));
    });
    return () => {
      cancelled = true;
    };
  }, [getPatients, doctorId]);

  const patientId = params.get("patient") || patients?.[0]?._id || "";
  const { data, error, reload } = useTimeline(patientId || null);
  const events = patientId && data ? data.events : null;
  const split = useMemo(
    () => (events ? splitTimeline(onlyType(events, filter), localDayKey(), nowHHMM()) : null),
    [events, filter]
  );

  return (
    <DoctorShell>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl sm:text-[44px] font-bold tracking-[-0.04em] leading-none">Patient records</h1>
          <p className="mt-2 text-[15px] text-forest-600 max-w-[60ch]">
            A patient&apos;s visits with you and all their lab reports, newest first.
          </p>
        </div>
        {patients && patients.length > 0 && (
          <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 text-[13px] font-medium text-forest-600">
            Patient
            <select
              value={patientId}
              onChange={(e) => {
                setFilter("all");
                setParams({ patient: e.target.value });
              }}
              className="h-11 min-w-[220px] rounded-full bg-white px-4 text-[15px] text-forest ring-1 ring-inset ring-sage-300 focus:outline focus:outline-2 focus:outline-coral"
            >
              {patients.map((p) => (
                <option key={p._id} value={p._id}>
                  {fullName(p)}
                </option>
              ))}
            </select>
          </label>
          {patientId && (
            <Link
              to={`/doctor/messages?with=${patientId}`}
              className="h-11 px-5 inline-flex items-center rounded-full bg-coral text-white text-sm font-semibold hover:bg-coral-600"
            >
              Message
            </Link>
          )}
          </div>
        )}
      </header>

      {patients && patients.length === 0 && (
        <p className="mt-8 text-[15px] text-forest-600">Patients appear here after their first appointment with you.</p>
      )}

      {events && events.length > 0 && (
        <div className="mt-6">
          <TimelineHeader counts={recordCounts(events)} filter={filter} onFilter={setFilter} />
        </div>
      )}

      <div className="mt-8 max-w-[760px]">
        {error && (
          <div role="alert" className="rounded-[22px] bg-coral-100 p-5 flex flex-wrap items-center justify-between gap-3">
            <p>{error}</p>
            <button type="button" onClick={reload} className="h-10 px-5 rounded-full bg-forest text-white text-sm font-semibold">
              Try again
            </button>
          </div>
        )}
        {patientId && !data && !error && <p className="text-forest-600">Loading…</p>}
        {split &&
          (split.upcoming.length + split.history.length === 0 ? (
            <p className="text-forest-600">Nothing of this kind yet.</p>
          ) : (
            <Timeline
              upcoming={split.upcoming}
              history={split.history}
              role="doctor"
              reportHref={(e) => `/doctor/reports?patient=${patientId}&report=${e.id}`}
            />
          ))}
      </div>
    </DoctorShell>
  );
};

export default PatientRecords;
