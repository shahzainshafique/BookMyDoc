import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import DoctorShell from "../../../Components/dashboard/doctor/workspace/DoctorShell";
import ReportUpload from "../../../Components/reports/ReportUpload";
import ReportList from "../../../Components/reports/ReportList";
import ReportDetail from "../../../Components/reports/ReportDetail";
import useReports from "../../../Hooks/useReports";
import useDocCall from "../../../Hooks/useDocCall";

const fullName = (p) => `${p.firstname} ${p.lastname}`;

// The doctor's view of their patients' lab reports, with the clinical
// summary first. The doctor can add a report for one of their patients.
const DoctorLabReports = () => {
  const doctorId = useSelector((state) => state.auth.doctorId);
  const { getPatients } = useDocCall();
  const [patients, setPatients] = useState([]);
  const [params] = useSearchParams();
  const [patientId, setPatientId] = useState(params.get("patient") || "");
  const { reports, loadError, reload, upload, retry, remove, openOriginal } = useReports({
    patientId: patientId || undefined,
  });
  const [selectedId, setSelectedId] = useState(params.get("report"));

  useEffect(() => {
    let cancelled = false;
    getPatients(doctorId).then((list) => {
      if (!cancelled) setPatients([...list].sort((a, b) => fullName(a).localeCompare(fullName(b))));
    });
    return () => {
      cancelled = true;
    };
  }, [getPatients, doctorId]);

  useEffect(() => {
    if (!reports) return;
    if (!reports.length) return setSelectedId(null);
    if (!reports.some((r) => r._id === selectedId)) setSelectedId(reports[0]._id);
  }, [reports, selectedId]);

  const selected = reports?.find((r) => r._id === selectedId);
  const chosen = useMemo(() => patients.find((p) => p._id === patientId), [patients, patientId]);

  const onFile = async (file) => {
    const res = await upload(file, patientId);
    if (!res.error) setSelectedId(res._id);
    return res;
  };

  return (
    <DoctorShell>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl sm:text-[44px] font-bold tracking-[-0.04em] leading-none">Lab reports</h1>
          <p className="mt-2 text-[15px] text-forest-600 max-w-[60ch]">
            Reports from your patients, read by AI into a clinical summary and a table of flagged results.
          </p>
        </div>
        <label className="flex flex-col gap-1 text-[13px] font-medium text-forest-600">
          Patient
          <select
            value={patientId}
            onChange={(e) => setPatientId(e.target.value)}
            className="h-11 min-w-[220px] rounded-full bg-white px-4 text-[15px] text-forest ring-1 ring-inset ring-sage-300 focus:outline focus:outline-2 focus:outline-coral"
          >
            <option value="">All patients</option>
            {patients.map((p) => (
              <option key={p._id} value={p._id}>
                {fullName(p)}
              </option>
            ))}
          </select>
        </label>
      </header>

      <div className="mt-6">
        <ReportUpload
          onFile={onFile}
          disabled={!patientId}
          hint={
            chosen
              ? `For ${fullName(chosen)}. PDF or a photo (JPEG, PNG), up to 5 MB.`
              : "Choose a patient above to add a report for them."
          }
        />
      </div>

      {loadError && !reports && (
        <div role="alert" className="mt-6 rounded-[22px] bg-coral-100 p-5 flex flex-wrap items-center justify-between gap-3">
          <p>Couldn&apos;t load reports.</p>
          <button type="button" onClick={reload} className="h-10 px-5 rounded-full bg-forest text-white text-sm font-semibold">
            Try again
          </button>
        </div>
      )}

      {reports && reports.length === 0 && (
        <p className="mt-8 text-[15px] text-forest-600">
          {chosen ? `No reports for ${fullName(chosen)} yet.` : "No reports from your patients yet."}
        </p>
      )}

      {reports && reports.length > 0 && (
        <div className="mt-6 grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)] items-start">
          <ReportList reports={reports} selectedId={selectedId} onSelect={setSelectedId} showPatient={!patientId} />
          {selected && (
            <ReportDetail
              report={selected}
              role="doctor"
              onRetry={retry}
              onDelete={remove}
              onOpen={openOriginal}
              canDelete={selected.uploadedBy === "doctor" && selected.uploaderId === doctorId}
            />
          )}
        </div>
      )}
    </DoctorShell>
  );
};

export default DoctorLabReports;
